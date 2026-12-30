import { afterEach, describe, expect, it } from 'vitest'
import { resolveResumeLaunchRecipe } from '../choices/resume-launch-recipe'
import { setAgentFullAccessPolicy } from '../permissions/agent-full-access-policy'
import { buildAgentResumeStartupPlan } from './tui-agent-resume-startup'
import {
  resolveTuiAgentLaunchArgs,
  resolveTuiAgentLaunchEnv,
  type AgentLaunchProfileSettings
} from '../choices/tui-agent-launch-defaults'

afterEach(() => setAgentFullAccessPolicy(() => false))

describe.each([false, true])('Codex recovery with full access blocked=%s', (blocked) => {
  it.each([false, true])('honors an explicit Ask over recorded Auto with fork=%s', (fork) => {
    setAgentFullAccessPolicy(() => blocked)
    const providerSession = { key: 'session_id', id: 'abc' } as const
    const recipe = resolveResumeLaunchRecipe(
      {
        agentArgs: '--approve-for-me --model example',
        agentCommand: "codex '--approve-for-me' '--model' 'example'",
        agentEnv: {}
      },
      'codex',
      providerSession,
      {}
    )
    const recover = (mode?: 'ask' | 'auto') =>
      buildAgentResumeStartupPlan({
        agent: 'codex',
        providerSession,
        cmdOverrides: {},
        platform: 'linux',
        ...recipe,
        fork,
        ...(mode && {
          sessionOptions: { mode },
          sessionOptionsOverrideAgentArgs: true,
          sessionOptionsOverrideRecordedCommand: true
        })
      })
    const ask = recover('ask')
    const command = ask?.launchCommand.replaceAll("'", '')
    expect(command).toContain(fork ? 'fork abc' : 'resume abc')
    expect(command).toContain('--model example')
    expect(command).toContain('-a on-request -s read-only -c approvals_reviewer=user')
    expect(JSON.stringify(ask)).not.toContain('--approve-for-me')
    expect(recover('auto')?.launchCommand).toContain('--approve-for-me')
    expect(recover()?.launchCommand).toContain('--approve-for-me')
  })
})

describe('permissions with no saved choice', () => {
  const claudeSession = {
    key: 'session_id',
    id: 'abc',
    permissionMode: 'bypassPermissions'
  } as const
  const resume = (agent: 'claude' | 'codex', settings: AgentLaunchProfileSettings) =>
    buildAgentResumeStartupPlan({
      agent,
      providerSession: claudeSession,
      cmdOverrides: {},
      platform: 'linux',
      ...resolveResumeLaunchRecipe(undefined, agent, claudeSession, settings)
    })?.launchCommand.replaceAll("'", '')

  it('launches with Ask flags and no bypass env', () => {
    expect(resolveTuiAgentLaunchArgs('claude', {})).toBe('--permission-mode default')
    expect(resolveTuiAgentLaunchArgs('gemini', {})).toBe('')
    expect(resolveTuiAgentLaunchEnv('goose', {})).toEqual({})
  })

  it('does not rebuild Claude bypass from the saved grant', () => {
    expect(resume('claude', {})).toContain('--permission-mode default')
    expect(resume('claude', { agentPermissionDefault: 'ask' })).not.toContain('dangerously')
    expect(resume('claude', { agentPermissionDefault: 'full-access' })).toContain(
      '--dangerously-skip-permissions'
    )
  })

  it('resumes Codex with explicit Ask instead of the thread permissions', () => {
    expect(resume('codex', {})).toContain('-a on-request -s read-only -c approvals_reviewer=user')
  })
})
