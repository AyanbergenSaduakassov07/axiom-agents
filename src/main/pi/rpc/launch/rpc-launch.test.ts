import { describe, expect, it } from 'vitest'
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import type { GlobalSettings } from '../../../../shared/settings/global-settings-types'
import { createPiRpcLaunchResolver } from '../../../runtime/agent-session/launch/structured-agent-launch-composition.test-support'
import { structuredAgentLaunchAdmission } from '../../../runtime/agent-session/launch/structured-agent-launch-support'
import { structuredAgentSettingGates } from '../../../runtime/agent-session/launch/structured-agent-setting-gates'
import { buildPiRpcLaunch } from './rpc-launch'

const OPTIONS = { command: 'pi', cwd: '/repo', fullAccess: false }

describe('Pi chat permission', () => {
  it('refuses to build a launch without Full access, unless its tools are limited', () => {
    expect(() => buildPiRpcLaunch(OPTIONS)).toThrow('needs Full access')
    expect(buildPiRpcLaunch({ ...OPTIONS, tools: 'read' }).args).toContain('--no-mcp')
    expect(buildPiRpcLaunch({ ...OPTIONS, fullAccess: true }).args).toContain('rpc')
  })

  it('resolves no Full access when nothing supplies the user choice', async () => {
    const record = {
      sessionId: 'chat',
      workspaceId: 'workspace',
      provider: 'pi',
      location: { executionHostId: 'local', wslDistro: null, workspaceId: 'workspace' },
      accountHome: { variable: 'PI_CODING_AGENT_DIR', path: '/pi-home' },
      providerHandleChain: []
    } as unknown as AgentSessionRecord
    const resolve = createPiRpcLaunchResolver({
      store: { getRecord: () => record, pinLaunchDirectory: async () => record },
      resolveWorkspacePath: async () => '/repo',
      resolveCommand: () => '/usr/bin/pi',
      probeVersion: async () => ({ version: '1.6.0' }),
      ensureBackgroundWorkBridge: async () => null
    })

    const launch = await resolve({
      sessionId: 'chat',
      workspaceId: 'workspace',
      hostId: 'local',
      agent: 'pi',
      providerHandle: null
    })

    expect(launch.fullAccess).toBe(false)
  })

  it.each([
    ['the default Ask', { agentPermissionDefault: 'ask' }, false],
    ['Full access chosen for all agents', { agentPermissionDefault: 'full-access' }, true],
    [
      'an Ask choice for Pi under Full access elsewhere',
      { agentPermissionDefault: 'full-access', agentPermissionOverrides: { pi: 'ask' } },
      false
    ],
    [
      'Pi given Full access itself',
      { agentPermissionDefault: 'ask', agentPermissionOverrides: { pi: 'full-access' } },
      true
    ]
  ] as const)('reads %s', async (_name, choice, allowed) => {
    const settings = choice as unknown as GlobalSettings

    expect(structuredAgentSettingGates(() => settings).resolvePiFullAccess?.()).toBe(allowed)
    if (!allowed) {
      const admitted = await structuredAgentLaunchAdmission(
        'pi',
        async () => '/repo',
        { requireStore: () => ({ getSettings: () => settings }) },
        true
      )
      expect(admitted).toEqual({ supported: false })
    }
  })
})
