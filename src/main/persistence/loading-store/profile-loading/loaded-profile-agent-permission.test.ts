import { expect, it } from 'vitest'
import { getDefaultPersistedState } from '../../../../shared/orca-profiles/constants'
import type { PersistedState } from '../../../../shared/orca-profiles/persisted-state-types'
import { prepareLoadedProfileSettings } from './prepare-loaded-profile-settings'

function load(settings: Record<string, unknown>) {
  const parsed = { settings } as unknown as PersistedState
  return prepareLoadedProfileSettings(parsed, getDefaultPersistedState('/home/user'), () => {})
    .migratedAgentPermission
}

it('installs no full access on a profile from before the bypass defaults', () => {
  const migrated = load({})

  expect(migrated.agentPermissionDefault).toBe('ask')
  expect(migrated.agentPermissionOverrides).toEqual({})
  expect(migrated.agentDefaultArgs).toEqual({})
  expect(migrated.agentDefaultEnv).toEqual({})
})

it('keeps the choices such a profile saved, and asks for every other agent', () => {
  const migrated = load({
    agentDefaultArgs: { claude: '--dangerously-skip-permissions', codex: '' }
  })

  expect(migrated.agentPermissionDefault).toBe('ask')
  expect(migrated.agentPermissionOverrides).toEqual({ claude: 'full-access', codex: 'own' })
})
