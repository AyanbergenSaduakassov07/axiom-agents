// @orca-isolated-worker -- Suite opens real SQLite journal workers in temporary state dirs.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { StructuredAgentSessionHost } from '../../../native-chat/agent-session-wire/host/structured-agent-session-host'
import { recordingStructuredAgentSessionLogger } from '../../../native-chat/agent-session-wire/host/testing/structured-agent-session-logger.test-fixture'
import { JournalSqlDatabase } from '../../../native-chat/agent-session-journal/database/journal-sql-database'
import {
  journalSqlReaderPath,
  journalSqlWorkerPath
} from '../../../native-chat/agent-session-journal/sql-writer/journal-sql-worker-bundle.test-fixture'
import { AgentSessionRecordStore } from '../records/agent-session-record-store'
import { readDeletedChats } from '../records/agent-session-record-forgets'
import {
  createPendingWritesDrainer,
  tearDownRuntime,
  type InstalledRuntime
} from './structured-agent-session-runtime-teardown'

let root: string
const openDatabases = new Set<JournalSqlDatabase>()

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'orca-runtime-teardown-drain-'))
})

afterEach(async () => {
  vi.restoreAllMocks()
  await Promise.all([...openDatabases].map((db) => db.close().catch(() => undefined)))
  openDatabases.clear()
  await rm(root, { recursive: true, force: true })
})

async function openRealStore(directory: string, mode: 'install' | 'observe' = 'install') {
  const journalDatabase = await JournalSqlDatabase.open(directory, {
    writerPath: journalSqlWorkerPath(),
    readerPath: journalSqlReaderPath(),
    onMaintenanceError: () => {}
  })
  openDatabases.add(journalDatabase)
  const store = AgentSessionRecordStore.open({
    journalDatabase,
    records:
      mode === 'observe'
        ? await journalDatabase.loadRecords()
        : await journalDatabase.installRecords(),
    hostId: 'local',
    legacySessionTabIds: [],
    deletedChats: await readDeletedChats(journalDatabase),
    teammateHomeBots: () => []
  })
  return { journalDatabase, store }
}

function makeInstalledRuntime(input: {
  journalDatabase: JournalSqlDatabase
  store: AgentSessionRecordStore
  adapter: { closeAll: () => Promise<void>; drainPendingWrites?: () => Promise<void> }
  extraAdapters?: readonly { drainPendingWrites?: () => Promise<void> }[]
  waitForRecovery?: () => Promise<void>
  logger: ReturnType<typeof recordingStructuredAgentSessionLogger>['logger']
}): InstalledRuntime {
  const { journalDatabase, store, adapter, extraAdapters = [], waitForRecovery, logger } = input
  // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: tearDownRuntime only invokes stopDelivery, flushAllStreamedEvents, drainStatusWrites, and reads deps.logger.
  const host = {
    deps: { logger },
    stopDelivery: () => {},
    flushAllStreamedEvents: async () => {},
    drainStatusWrites: async () => {}
  } as unknown as StructuredAgentSessionHost
  return {
    host,
    adapter,
    journalDatabase,
    waitForRecovery: waitForRecovery ?? (async () => {}),
    drainPendingWrites: createPendingWritesDrainer([adapter, ...extraAdapters], store, logger)
  }
}

describe('tearDownRuntime pending write drain', () => {
  it('bounds a wedged pending write, logs one warning, clears its timer, and still closes the journal', async () => {
    const { journalDatabase, store } = await openRealStore(root)
    const logging = recordingStructuredAgentSessionLogger()
    const deadlineMs = 37
    const deadlineHandles: ReturnType<typeof setTimeout>[] = []
    const realSetTimeout = globalThis.setTimeout
    const captureSetTimeout = (targetMs: number, into: ReturnType<typeof setTimeout>[]) =>
      vi.spyOn(globalThis, 'setTimeout').mockImplementation(
        // oxlint-disable-next-line typescript/consistent-type-assertions -- SAFETY: wrapper forwards all arguments to real setTimeout and returns its exact handle.
        ((callback: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => {
          const handle = realSetTimeout(callback, ms, ...args)
          if (ms === targetMs) {
            into.push(handle)
          }
          return handle
        }) as typeof setTimeout
      )
    captureSetTimeout(deadlineMs, deadlineHandles)
    const clearTimeoutSpy = vi.spyOn(globalThis, 'clearTimeout')

    const adapter = {
      closeAll: async () => {},
      drainPendingWrites: () => new Promise<void>(() => {})
    }
    const installed = makeInstalledRuntime({
      journalDatabase,
      store,
      adapter,
      logger: logging.logger
    })
    await tearDownRuntime(installed, 'quit', { pendingWritesTimeoutMs: deadlineMs })
    openDatabases.delete(journalDatabase)

    const drainWarnings = logging.entries.filter(
      (entry) => entry.fields.scope === 'runtime-teardown-drain'
    )
    expect(drainWarnings).toHaveLength(1)
    expect(deadlineHandles).toHaveLength(1)
    expect(clearTimeoutSpy).toHaveBeenCalledWith(deadlineHandles[0])
    await expect(journalDatabase.loadRecords()).rejects.toThrow(/closed/i)

    // Fast-completion path also clears its exact deadline timer handle without logging a timeout.
    const fast = await openRealStore(await mkdtemp(join(root, 'fast-')))
    const fastLogging = recordingStructuredAgentSessionLogger()
    const fastDeadlineMs = 4_321
    const fastHandles: ReturnType<typeof setTimeout>[] = []
    captureSetTimeout(fastDeadlineMs, fastHandles)
    await tearDownRuntime(
      makeInstalledRuntime({
        journalDatabase: fast.journalDatabase,
        store: fast.store,
        adapter: { closeAll: async () => {}, drainPendingWrites: async () => {} },
        logger: fastLogging.logger
      }),
      'quit',
      { pendingWritesTimeoutMs: fastDeadlineMs }
    )
    openDatabases.delete(fast.journalDatabase)
    expect(fastHandles).toHaveLength(1)
    expect(clearTimeoutSpy).toHaveBeenCalledWith(fastHandles[0])
    expect(fastLogging.entries).toEqual([])
  })
})
