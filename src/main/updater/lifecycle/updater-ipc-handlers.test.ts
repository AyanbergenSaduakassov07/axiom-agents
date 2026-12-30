import { beforeEach, describe, expect, it, vi } from 'vitest'

const { handlers, loadUpdaterService } = vi.hoisted(() => ({
  handlers: new Map<string, (...args: unknown[]) => Promise<unknown>>(),
  loadUpdaterService: vi.fn()
}))

vi.mock('electron', () => ({
  app: { getVersion: () => '1.0.0' },
  ipcMain: {
    removeHandler: () => {},
    handle: (channel: string, handler: (...args: unknown[]) => Promise<unknown>) => {
      handlers.set(channel, handler)
    }
  }
}))
vi.mock('../updater-service-slot', () => ({
  getLoadedUpdateStatus: () => ({ state: 'idle' }),
  loadUpdaterService
}))
vi.mock('../../ipc/ui', () => ({ isFullTrustUIRenderer: () => true }))

import { registerUpdaterHandlers } from './updater-ipc-handlers'

// Catches a manual check or the build picker querying the upstream feed.
describe('updater IPC with updates off', () => {
  beforeEach(() => registerUpdaterHandlers())

  it('answers a manual check without loading the updater', async () => {
    const send = vi.fn()
    await handlers.get('updater:check')!({ sender: { send } }, { targetTag: 'v9.9.9' })

    expect(send).toHaveBeenCalledWith('updater:status', {
      state: 'not-available',
      userInitiated: true
    })
    expect(loadUpdaterService).not.toHaveBeenCalled()
  })

  it('lists no builds', async () => {
    await expect(handlers.get('updater:listBuilds')!({}, 'stable')).resolves.toEqual({
      ok: true,
      channel: 'stable',
      builds: []
    })
    expect(loadUpdaterService).not.toHaveBeenCalled()
  })
})
