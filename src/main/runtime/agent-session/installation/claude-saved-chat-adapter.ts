import { AgentSessionAcquisitionRefusal } from '../../../native-chat/agent-session-wire/providers/structured-agent-session-adapter-errors'
import type { StructuredAgentRuntimeAdapter } from './structured-agent-runtime-registration-types'

const refuse = async (): Promise<never> => {
  throw new AgentSessionAcquisitionRefusal('Claude runs only as a terminal agent in this build')
}

/** Claude has no chat runtime here: chats saved by earlier builds stay readable and never start. */
export function createClaudeSavedChatAdapter(): StructuredAgentRuntimeAdapter {
  return {
    supportsLocation: () => false,
    open: refuse,
    acquire: refuse,
    dispatch: refuse,
    cancelTurn: refuse,
    answerPrompt: refuse,
    setOption: refuse,
    closeAll: async () => undefined
  }
}
