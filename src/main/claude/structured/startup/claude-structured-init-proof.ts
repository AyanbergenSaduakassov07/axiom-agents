import { isPlainRecord } from '../../../../shared/validation/plain-record'

export function readClaudeFrameString(source: Record<string, unknown>, key: string): string | null {
  const value = source[key]
  return typeof value === 'string' && value.length > 0 ? value : null
}

/** Claude sends ANTHROPIC_CUSTOM_HEADERS' Authorization or X-Api-Key line without a login. */
export function claudeCustomHeadersCarryCredential(headers: unknown): boolean {
  return (
    typeof headers === 'string' &&
    /^[ \t]*(?:authorization|x-api-key)[ \t]*:[ \t]*\S/im.test(headers)
  )
}

/** Whether Claude sends a credential header without a login; its settings env outranks the
 *  launch env's verdict, taken once at launch so the session keeps no credential. */
export function claudeSendsCustomAuthHeader(
  settings: unknown,
  launchSendsCustomAuthHeader: boolean
): boolean {
  const effective =
    isPlainRecord(settings) && isPlainRecord(settings.effective) ? settings.effective : {}
  const settingsHeaders = isPlainRecord(effective.env)
    ? effective.env.ANTHROPIC_CUSTOM_HEADERS
    : undefined
  return settingsHeaders === undefined || settingsHeaders === null
    ? launchSendsCustomAuthHeader
    : claudeCustomHeadersCarryCredential(settingsHeaders)
}
