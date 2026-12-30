// What a resting chat's `/` probe loads: the same discovery inputs its launch would get, so the
// provider lists what the chat would load, without starting it.
import type { AgentSessionRecord } from '../../../../shared/agent-session/lifecycle/agent-session-record'
import { NO_LINKED_SKILLS } from '../../../native-chat/native-chat-skill-roots'
import { enabledNativeChatVisualsSkill } from '../../../native-chat/conversation-files/native-chat-visuals-delivery'
import { codexSkillRoots } from '../../../codex/structured/launch/codex-structured-skill-roots'
import { AcpAtRestCommandCatalog } from '../../../acp/discovery/acp-at-rest-commands'
import { acpListsCommandsAtRest } from '../../../acp/discovery/acp-model-discovery-policy'
import type { AcpLaunchSpec } from '../../../acp/launch/acp-launch-contract'
import { resolveNativeChatVisualsSkillLocation } from '../../../native-chat/conversation-files/native-chat-visuals-skill-location'
import type { StructuredAgentAdapterContext } from './structured-agent-runtime-registration-types'
import type { StructuredAgentSessionRuntimeDeps } from './structured-agent-session-runtime-contract'

type AtRestDiscoveryDeps = Pick<
  StructuredAgentSessionRuntimeDeps,
  'prepareSessionLinkedSkills' | 'readOnlySession' | 'nativeChatVisuals'
>

/** The bot folder a launch would load; rejects when it can't be brought up to date. */
async function linkedSkills(deps: AtRestDiscoveryDeps, record: AgentSessionRecord) {
  return (await deps.prepareSessionLinkedSkills?.(record)) ?? NO_LINKED_SKILLS
}

/** The visuals skill a launch would load: none for a read-only chat, or with visuals off. */
async function visualsSkill(deps: AtRestDiscoveryDeps, record: AgentSessionRecord) {
  return !deps.nativeChatVisuals || deps.readOnlySession?.(record.sessionId)
    ? null
    : enabledNativeChatVisualsSkill({ isEnabled: deps.nativeChatVisuals.isEnabled })
}

/** Codex's skill roots for a resting chat. A bot with no linked projects passes no linked root, so
 *  it shares the probe of chats without one; a link change retires its menu. */
export function codexAtRestSkillRoots(deps: AtRestDiscoveryDeps) {
  return async (record: AgentSessionRecord): Promise<string[]> => {
    const [linked, visuals] = await Promise.all([
      linkedSkills(deps, record),
      visualsSkill(deps, record)
    ])
    return codexSkillRoots({
      ...(visuals ? { visualsSkillsRoot: visuals.skillsRoot } : {}),
      ...(linked.root && linked.projects.length > 0
        ? { linkedSkillsRoot: linked.root.skillsRoot }
        : {})
    })
  }
}

/** A throwaway session in the chat's folder reports the commands that chat gets. */
export function acpAtRestCommandCatalog(
  spec: AcpLaunchSpec,
  context: StructuredAgentAdapterContext
): { atRestCommands: AcpAtRestCommandCatalog } | Record<never, never> {
  if (!acpListsCommandsAtRest(spec.modelDiscovery)) {
    return {}
  }
  const { deps } = context
  return {
    atRestCommands: new AcpAtRestCommandCatalog(spec, {
      ...deps.acpLaunchCommand,
      resolveWorkspacePath: deps.resolveWorkspacePath,
      resolveEnvironment: context.environment.resolveBaseEnvironment,
      refreshEnvironmentAfterMiss: context.environment.refreshAfterMissingProgram,
      resolveLaunchEnv: deps.resolveAgentLaunchEnv,
      resolveCommandSettings: deps.resolveAgentCommandSettings,
      dataDirectory: deps.stateDirectory,
      resolveVisualsSkill: () =>
        deps.nativeChatVisuals && deps.nativeChatVisuals.isEnabled?.() !== false
          ? resolveNativeChatVisualsSkillLocation()
          : Promise.resolve(null),
      logger: deps.logger
    })
  }
}
