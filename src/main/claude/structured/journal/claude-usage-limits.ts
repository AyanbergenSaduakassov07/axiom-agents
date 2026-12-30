import {
  agentSessionFailureFact,
  providerDiagnostic,
  type AgentSessionFailureFact
} from '../../../../shared/agent-session/failures/agent-session-failure'
import type { AgentTurnFailure } from '../../../../shared/agent-status/lifecycle/main-agent-status'
import { claudeLimitLine, claudePooledUsageLimit } from './claude-limit-line'

/** A terminal Claude's StopFailure `rate_limit`: a usage limit when its message is the CLI's own
 *  limit line, else a failed response. Other errors are not worded here. */
export function claudeStopFailureFact(
  failure: AgentTurnFailure | undefined,
  now: number
): AgentSessionFailureFact | null {
  if (failure?.error !== 'rate_limit') {
    return null
  }
  const text = failure.message ?? ''
  const detail = providerDiagnostic(text, 'person')
  const limit = claudePooledUsageLimit(text, now) ?? claudeLimitLine(text, now)
  if (!limit) {
    return agentSessionFailureFact('providerResponseFailed', { detail })
  }
  return agentSessionFailureFact('usageLimitReached', {
    usageLimit: limit,
    detail
  })
}
