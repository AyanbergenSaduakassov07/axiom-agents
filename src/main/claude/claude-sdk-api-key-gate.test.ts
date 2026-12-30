import { describe, expect, it, vi } from 'vitest'
import { openClaudeStreamJsonConnection } from './claude-stream-json-connection'

const reachedSdk = new Error('reached the SDK')

async function startChat(env: Record<string, string>) {
  const query = vi.fn(() => {
    throw reachedSdk
  })
  const error = await openClaudeStreamJsonConnection(
    {
      pathToClaudeCodeExecutable: 'unused',
      cwd: process.cwd(),
      options: {},
      // An absent config folder keeps the developer's own ~/.claude.json out of the check.
      env: { CLAUDE_CONFIG_DIR: '/nonexistent-claude-config', ...env }
    },
    {},
    undefined,
    query
  ).catch((caught: unknown) => caught)
  return { query, error }
}

describe('Claude SDK chat authentication', () => {
  it.each<[string, Record<string, string>]>([
    ['a stored subscription login', {}],
    ['a subscription OAuth token', { CLAUDE_CODE_OAUTH_TOKEN: 'oauth' }],
    ['a blank API key', { ANTHROPIC_API_KEY: ' ' }],
    [
      'a bearer token that outranks the key',
      { ANTHROPIC_API_KEY: 'key', ANTHROPIC_AUTH_TOKEN: 'token' }
    ]
  ])('never starts an SDK chat on %s', async (_name, env) => {
    const { query, error } = await startChat(env)

    expect(query).not.toHaveBeenCalled()
    expect(error).toMatchObject({ name: 'AgentSessionPreSpawnError' })
  })

  it('starts one when an API key authenticates it', async () => {
    const { query, error } = await startChat({ ANTHROPIC_API_KEY: 'key' })

    expect(query).toHaveBeenCalledOnce()
    expect(error).toBe(reachedSdk)
  })
})
