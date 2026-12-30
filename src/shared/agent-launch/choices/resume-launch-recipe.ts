import type {
  AgentProviderSessionMetadata,
  SleepingAgentLaunchConfig
} from '../../agent-session/lifecycle/agent-session-resume'
import type { TuiAgent } from '../catalog/tui-agent'
import { YOLO_TUI_AGENT_ARGS } from '../permissions/tui-agent-permissions'
import {
  agentPermissionArgs,
  hasTypedAgentPermission,
  resolveAgentPermission
} from '../permissions/tui-agent-permission-choice'
import type { AgentLaunchProfileSettings } from './tui-agent-launch-defaults'

const CLAUDE_BYPASS_ARGS = YOLO_TUI_AGENT_ARGS.claude ?? ''

type ResumeSettings =
  | Pick<
      AgentLaunchProfileSettings,
      'agentDefaultEnv' | 'agentPermissionDefault' | 'agentPermissionOverrides'
    >
  | null
  | undefined

/** The user's current choice; a saved bypass grant alone never restores it. */
function unrecordedResumeArgs(
  agent: TuiAgent,
  providerSession: AgentProviderSessionMetadata | null | undefined,
  settings: ResumeSettings
): string {
  const choice = hasTypedAgentPermission(settings)
    ? resolveAgentPermission(agent, settings).choice
    : 'ask'
  if (choice !== 'full-access') {
    return agentPermissionArgs(agent, choice)
  }
  // Why Claude only: its hooks are the ones that report a root agent's permission mode.
  return agent === 'claude' && providerSession?.permissionMode === 'bypassPermissions'
    ? CLAUDE_BYPASS_ARGS
    : ''
}

// Any case, as on Windows: the agent's host is not always this one, and POSIX tools ignore other spellings.
const CONNECTION_ENV_NAME =
  /_PROXY$|^(?:NODE_EXTRA_CA_CERTS|SSL_CERT_FILE|SSL_CERT_DIR|REQUESTS_CA_BUNDLE)$/i

function configuredConnectionEnv(
  agent: TuiAgent,
  settings: ResumeSettings
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(settings?.agentDefaultEnv?.[agent] ?? {}).filter(([name]) =>
      CONNECTION_ENV_NAME.test(name)
    )
  )
}

/**
 * Replay the recorded recipe; without one, no settings Arguments, only the current permission choice.
 * Of the settings env only connection variables pass: any other name could widen permissions or move the session store.
 */
export function resolveResumeLaunchRecipe(
  launchConfig: SleepingAgentLaunchConfig | undefined,
  agent: TuiAgent,
  providerSession: AgentProviderSessionMetadata | null | undefined,
  settings: ResumeSettings
): SleepingAgentLaunchConfig {
  if (!launchConfig) {
    return {
      agentArgs: unrecordedResumeArgs(agent, providerSession, settings),
      agentEnv: configuredConnectionEnv(agent, settings)
    }
  }
  return {
    agentArgs: launchConfig.agentArgs,
    agentEnv: launchConfig.agentEnv,
    ...(launchConfig.agentCommand ? { agentCommand: launchConfig.agentCommand } : {}),
    ...(launchConfig.ompResumeFilePath
      ? { ompResumeFilePath: launchConfig.ompResumeFilePath }
      : {}),
    ...(launchConfig.forkParentSessionId
      ? { forkParentSessionId: launchConfig.forkParentSessionId }
      : {})
  }
}
