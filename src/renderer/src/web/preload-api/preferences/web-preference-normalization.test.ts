import { expect, it } from 'vitest'
import { migrateStoredWebSettings } from './web-preference-normalization'

it('asks for the agents a browser-saved profile never set', () => {
  const migrated = migrateStoredWebSettings({ agentDefaultArgs: { claude: '--verbose' } })

  expect(migrated.agentPermissionDefault).toBe('ask')
  expect(migrated.agentPermissionOverrides).toEqual({ claude: 'own' })
})
