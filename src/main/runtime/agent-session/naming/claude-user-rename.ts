import type { StructuredAgentSessionConversationNaming } from '../../../native-chat/agent-session-wire/host/structured-agent-session-host-types'
import {
  neverThrowingStructuredAgentSessionLogger,
  type StructuredAgentSessionLogger
} from '../../../native-chat/agent-session-wire/host/structured-agent-session-logger'
import type { AgentSessionUserNameExpectation } from '../records/agent-session-record-conversation-name'
import type { AgentSessionRecordStore } from '../records/agent-session-record-store'

/** Wires ACP title sync and provider-scoped baseline persistence onto the record store. */
export function acpConversationTitleSyncDeps(deps: {
  source: string
  store: Pick<AgentSessionRecordStore, 'getRecord' | 'updateRecord'>
  naming: StructuredAgentSessionConversationNaming | undefined
  logger: StructuredAgentSessionLogger
}) {
  const logger = neverThrowingStructuredAgentSessionLogger(deps.logger)
  const warn = (msg: string, sessionId: string, error: unknown) =>
    logger.warn(msg, { scope: 'conversation-name', sessionId, error })
  return {
    onTitleChanged: async (
      sessionId: string,
      name: string,
      options?: { explicitRename?: boolean; expectation?: AgentSessionUserNameExpectation }
    ): Promise<boolean> => {
      const explicit = options?.explicitRename === true
      try {
        return explicit
          ? (
              await deps.naming?.setUserName(
                sessionId,
                name,
                'rename',
                undefined,
                options.expectation
              )
            )?.changed === true
          : (await deps.naming?.setProviderName(sessionId, name)) === true
      } catch (error: unknown) {
        const label = explicit ? `name from a ${deps.source} rename` : `title from ${deps.source}`
        warn(`saving the ${label} failed`, sessionId, error)
        throw error
      }
    },
    providerTitle: {
      read: (sessionId: string, providerSessionId: string) => {
        const stored = deps.store.getRecord(sessionId)?.providerConversationTitle
        return stored?.providerSessionId === providerSessionId ? stored.title : undefined
      },
      readNameExpectation: (sessionId: string): AgentSessionUserNameExpectation | undefined => {
        const record = deps.store.getRecord(sessionId)
        return record
          ? {
              expectedName: record.conversationName ?? null,
              expectedNameSource: record.conversationNameSource === 'user' ? 'user' : null
            }
          : undefined
      },
      write: async (sessionId: string, providerSessionId: string, title: string): Promise<void> => {
        try {
          await deps.store.updateRecord(sessionId, {
            kind: 'provider-title',
            title: { providerSessionId, title },
            provider: deps.source,
            now: Date.now()
          })
        } catch (error) {
          warn('saving the provider conversation title failed', sessionId, error)
          throw error
        }
      }
    }
  }
}
