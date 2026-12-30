import { claudeRecord } from './claude-structured-item-translation'
import { agentSessionCompactionRow } from '../../../../shared/agent-session/conversation-context/agent-session-compaction'

/** The compaction row for a boundary, with the sizes Claude reported: the live stream spells them
 *  snake_case, the saved transcript camelCase. */
export function claudeCompactionRow(message: Record<string, unknown>) {
  const live = claudeRecord(message.compact_metadata)
  const saved = claudeRecord(message.compactMetadata)
  return agentSessionCompactionRow(
    live?.pre_tokens ?? saved?.preTokens,
    live?.post_tokens ?? saved?.postTokens
  )
}
