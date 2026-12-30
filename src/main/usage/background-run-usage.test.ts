import { chmod, mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import type { CodexAppServerConnectionHandlers } from '../codex/app-server/codex-app-server-connection-types'
import { CodexStructuredSessionAdapter } from '../codex/structured/session-lifecycle/codex-structured-session-adapter'
import { scanCodexUsageFiles } from '../codex-usage/scanner'
import { resolveCodexAutomationRunUsage } from '../codex-usage/codex-automation-run-attribution'
import { recordCodexBackgroundUsage } from './background-run-usage'

// The scans read the home folder, some of it at import: it must never be the real one.
const root = await vi.hoisted(async () => {
  const { mkdtempSync, realpathSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const path = await import('node:path')
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), 'orca-background-usage-')))
  for (const name of ['HOME', 'USERPROFILE', 'ORCA_USER_DATA_PATH', 'CODEX_HOME']) {
    vi.stubEnv(name, dir)
  }
  vi.stubEnv('CLAUDE_CONFIG_DIR', '')
  return dir
})
const NOW = '2026-12-26T12:00:00.000Z'
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
})
afterAll(async () => {
  vi.useRealTimers()
  await rm(root, { recursive: true, force: true })
  vi.unstubAllEnvs()
})

const folder = join(root, 'release-notes')
const worktrees = [
  { repoId: 'r', worktreeId: 'r::release-notes', path: folder, displayName: 'Release notes' }
]
const acquire = (agent: 'codex', sessionId: string) => ({
  identity: { sessionId, workspaceId: 'w', hostId: 'local', agent, providerHandle: null },
  fence: 1,
  spawnToken: 'spawn',
  events: { appendItem: () => {}, appendTombstone: () => {}, publish: () => {} }
})

async function openCodex(threadId: string, ephemeral?: true) {
  let handlers: CodexAppServerConnectionHandlers = {}
  const adapter = new CodexStructuredSessionAdapter({
    resolveLaunch: async () => ({
      command: 'codex',
      args: ['app-server'],
      cwd: folder,
      codexHome: root,
      resumeThreadId: null,
      ...(ephemeral ? { ephemeral } : {})
    }),
    openConnection: async (_launch, opened) => {
      handlers = opened ?? {}
      await handlers.onSpawned?.(42_000)
      return {
        pid: 42_000,
        closed: false,
        request: async (method: string) =>
          method === 'thread/start'
            ? { thread: { id: threadId, turns: [] }, model: 'gpt-5-codex', cwd: folder }
            : method.endsWith('/list')
              ? { data: [] }
              : {},
        notify: () => {},
        respond: () => true,
        respondWithError: () => {},
        close: async () => true
      }
    },
    readProcessStartTime: async () => 1,
    sharedServers: () => false
  })
  const { acquisitionGeneration } = await adapter.acquire(acquire('codex', threadId))
  const { signal } = new AbortController()
  await adapter.open({ sessionId: threadId, fence: 1, acquisitionGeneration, signal })
  const counts = (inputTokens: number, outputTokens: number) => ({
    inputTokens,
    cachedInputTokens: 0,
    cacheWriteInputTokens: 0,
    outputTokens,
    reasoningOutputTokens: 0,
    totalTokens: inputTokens + outputTokens
  })
  return (total: [number, number], last: [number, number]) =>
    handlers.onNotification?.('thread/tokenUsage/updated', {
      threadId,
      turnId: 'turn-1',
      tokenUsage: { total: counts(...total), last: counts(...last), modelContextWindow: 1 }
    })
}

/** A session file the agent saved itself. */
async function saveSession(path: string[], rows: object[]): Promise<void> {
  await mkdir(join(root, ...path.slice(0, -1)), { recursive: true })
  await writeFile(join(root, ...path), rows.map((row) => `${JSON.stringify(row)}\n`).join(''))
}

const savedRollout = (threadId: string, turnId: string, counts: object) => {
  const timestamp = NOW
  const info = { total_token_usage: counts, last_token_usage: counts }
  return saveSession(
    ['.codex', 'sessions', '2026', '12', '26', `rollout-2026-12-26T10-00-00-${threadId}.jsonl`],
    [
      {
        type: 'session_meta',
        timestamp,
        payload: { id: threadId, session_id: threadId, cwd: folder }
      },
      { type: 'turn_context', timestamp, payload: { turn_id: turnId, model: 'gpt-5-codex' } },
      { type: 'event_msg', timestamp, payload: { type: 'token_count', info } }
    ]
  )
}

it('counts a Codex run once and keeps the usage of an automation run beside it', async () => {
  const startedAt = Date.parse(NOW)
  const counts = { input_tokens: 100, output_tokens: 40, total_tokens: 140 }
  await savedRollout('thread-automation', 'turn-automation', counts)
  const report = await openCodex('thread-background', true)
  report([100, 40], [100, 40])
  report([100, 40], [100, 40])
  report([300, 100], [200, 60])
  await savedRollout('thread-background', 'turn-1', counts)
  const reportBeside = await openCodex('thread-beside', true)
  reportBeside([10, 4], [10, 4])
  const savedChat = await openCodex('thread-saved')
  savedChat([9_000, 9_000], [9_000, 9_000])

  let scan = await scanCodexUsageFiles(worktrees, [])
  await vi.waitFor(async () => {
    scan = await scanCodexUsageFiles(worktrees, [])
    expect(scan.dailyAggregates).toMatchObject([
      {
        model: 'gpt-5-codex',
        worktreeId: 'r::release-notes',
        inputTokens: 410,
        outputTokens: 144,
        totalTokens: 554
      }
    ])
  })
  const again = await scanCodexUsageFiles(worktrees, scan.processedFiles)
  expect(again.dailyAggregates).toEqual(scan.dailyAggregates)

  const run = { worktreeId: 'r::release-notes', terminalSessionId: null, startedAt }
  const scanState = {
    enabled: true,
    lastScanStartedAt: null,
    lastScanCompletedAt: null,
    lastScanError: null
  }
  expect(
    await resolveCodexAutomationRunUsage(
      { ...run, providerSessionId: 'thread-automation', completedAt: startedAt },
      {
        getState: () => ({ schemaVersion: 1, worktreeFingerprint: null, ...scan, scanState }),
        refresh: async () => scanState,
        isScanning: () => false
      }
    )
  ).toMatchObject({ status: 'known', totalTokens: 140 })
})

it('counts a Codex report that lacks its total or its last count', async () => {
  const [first, second] = [
    { inputTokens: 100, outputTokens: 40, totalTokens: 140 },
    { inputTokens: 200, outputTokens: 60, totalTokens: 260 }
  ]
  const run = { cwd: folder, model: 'gpt-5-codex' }
  const report = (threadId: string, tokenUsage: object) =>
    recordCodexBackgroundUsage({ threadId, turnId: 'turn-1', tokenUsage }, threadId, run)
  report('thread-total-only', { total: first })
  report('thread-total-only', { total: second })
  report('thread-last-only', { last: first })
  report('thread-last-only', { last: second })
  await vi.waitFor(async () => {
    const { sessions } = await scanCodexUsageFiles(worktrees, [])
    const totalOf = (id: string) => sessions.find((s) => s.sessionId === id)?.totalTokens
    expect([totalOf('thread-total-only'), totalOf('thread-last-only')]).toEqual([260, 400])
  })
})

it.skipIf(process.platform === 'win32' || process.getuid?.() === 0)(
  'still counts saved sessions when a background file or folder is unreadable',
  async () => {
    const dir = join(root, 'background-run-usage', 'codex')
    const total = async () =>
      (await scanCodexUsageFiles(worktrees, [])).dailyAggregates[0]?.totalTokens
    await chmod(join(dir, 'thread-background.jsonl'), 0o000)
    expect(await total()).toBe(954)
    await chmod(dir, 0o000)
    const withoutFolder = await total()
    await chmod(dir, 0o700)
    expect(withoutFolder).toBe(280)
  }
)
