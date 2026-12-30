import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { AgentStateRulesLiveUpdater } from './agent-state-rules-live-update'

// Catches upstream rewriting how this build reads agent screens.
it('never downloads upstream agent state rules', async () => {
  const userDataPath = await mkdtemp(join(tmpdir(), 'axiom-rules-'))
  const fetch = vi.fn(async () => new Response('{}'))
  const updater = new AgentStateRulesLiveUpdater({
    userDataPath,
    appVersion: '1.0.0',
    isPackaged: true,
    fetch,
    readSettings: () => ({ agentStateRulesPath: '', agentStateRulesLiveUpdates: true }),
    onActivated: vi.fn()
  })
  try {
    await updater.start()
    expect(fetch).not.toHaveBeenCalled()
  } finally {
    updater.stop()
    await rm(userDataPath, { recursive: true, force: true })
  }
})
