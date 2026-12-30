import { expect, it } from 'vitest'
import { LOCAL_EXECUTION_HOST_ID } from '#shared/execution-host/execution-host'
import { buildNewTabAgentMenuRows } from '#shared/agent-launch/picker/agent-launch-picker-rows'
import { StructuredAgentRegistry } from '../../../native-chat/agent-session-wire/providers/structured-agent-registry'
import { createClaudeSavedChatAdapter } from './claude-saved-chat-adapter'
import { structuredAgentRuntimeMetadata } from './structured-agent-runtime-metadata'
import { STRUCTURED_AGENT_RUNTIME_REGISTRATIONS } from './structured-agent-runtime-registrations'

it('never starts a Claude chat and offers only its terminal', async () => {
  expect(
    structuredAgentRuntimeMetadata('claude')?.supportsLocation({
      executionHostId: LOCAL_EXECUTION_HOST_ID,
      wslDistro: null,
      workspaceId: '',
      workspaceKind: 'folder'
    })
  ).toBe(false)
  const adapter = createClaudeSavedChatAdapter()
  await expect(async () => adapter.acquire({} as never)).rejects.toThrow('only as a terminal agent')

  const rows = buildNewTabAgentMenuRows({
    settings: null,
    detectedOnHost: ['claude', 'codex'],
    chatAgents: ['claude', 'codex'],
    hostChatAnswer: (agent) => (agent === 'claude' ? 'terminal-only' : 'yes'),
    chatProgram: () => 'available'
  })
  expect(
    rows.filter((row) => 'agent' in row && row.agent === 'claude').map((row) => row.kind)
  ).toEqual(['cli'])
})

it('registers beside the other agents, so their chat host still installs', () => {
  const claude = STRUCTURED_AGENT_RUNTIME_REGISTRATIONS.find(
    ({ definition }) => definition.agent === 'claude'
  )!
  const adapter = claude.createAdapter({} as never)
  expect(
    new StructuredAgentRegistry([{ definition: claude.definition, adapter }]).capabilities('claude')
  ).toMatchObject({ rewind: false, compact: false })
})
