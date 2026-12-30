import { readEnvironmentVariable } from '../../shared/shell/launch/environment-overlay'
import { AgentSessionPreSpawnError } from '../native-chat/agent-session-wire/providers/structured-agent-session-adapter-errors'
import { withoutRejectedClaudeApiKey } from './configuration/claude-rejected-api-key'
import {
  CLAUDE_NON_SUBSCRIPTION_ENV,
  isNonSubscriptionEnvInUse
} from './structured/lifecycle/claude-structured-acquisition-message'

/** Credentials Claude Code ranks above ANTHROPIC_API_KEY. */
const OUTRANKS_API_KEY = CLAUDE_NON_SUBSCRIPTION_ENV.filter(
  (name) => name === 'ANTHROPIC_AUTH_TOKEN' || name.startsWith('CLAUDE_CODE_USE_')
)

/** The Agent SDK may run only when an API key authenticates it, never a Claude subscription.
 *  shortcut: reads the launch env only, so an `apiKeyHelper` setup gets the terminal agent. */
export async function claudeSdkApiKeyAuthenticates(env: Record<string, string>): Promise<boolean> {
  if (
    OUTRANKS_API_KEY.some((name) =>
      isNonSubscriptionEnvInUse(name, readEnvironmentVariable(env, name))
    )
  ) {
    return false
  }
  const effective = await withoutRejectedClaudeApiKey(env)
  return Boolean(readEnvironmentVariable(effective, 'ANTHROPIC_API_KEY')?.trim())
}

export async function assertClaudeSdkApiKey(env: Record<string, string>): Promise<void> {
  if (!(await claudeSdkApiKeyAuthenticates(env))) {
    throw new AgentSessionPreSpawnError(
      new Error('Claude chat needs an API key. A Claude subscription runs in the terminal only.')
    )
  }
}
