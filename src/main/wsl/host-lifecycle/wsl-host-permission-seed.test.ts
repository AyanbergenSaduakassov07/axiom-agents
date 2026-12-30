import { expect, it, vi } from 'vitest'
import { seedWslHostAgentPermission, type WslHostPermissionSeed } from './wsl-host-permission-seed'

async function seed(local: WslHostPermissionSeed['local']) {
  const call = vi.fn<WslHostPermissionSeed['call']>(async () => ({
    id: '1',
    ok: true,
    result: {},
    _meta: { runtimeId: 'host' }
  }))
  await seedWslHostAgentPermission({ local, hostSupports: async () => 'supported', call })
  return call.mock.calls[0]?.[1]
}

it('seeds Ask for the other agents when the global choice is missing', async () => {
  await expect(seed({ agentPermissionOverrides: { codex: 'auto' } })).resolves.toMatchObject({
    choice: 'ask',
    overrides: { codex: 'auto' }
  })
})

it('sends nothing for Ask, and sends a Full access the user chose', async () => {
  await expect(seed({})).resolves.toBeUndefined()
  await expect(seed({ agentPermissionDefault: 'full-access' })).resolves.toMatchObject({
    choice: 'full-access'
  })
})
