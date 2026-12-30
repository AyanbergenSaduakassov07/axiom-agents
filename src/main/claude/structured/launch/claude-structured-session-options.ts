import { text } from './claude-structured-model-catalog'
import { asPlainRecord } from '#shared/validation/plain-record'

/** CLI resolution of env, settings and defaults; null effort sends none, and older CLIs omit the block. */
export function readClaudeSettingsApplied(
  settings: unknown
): { model?: string; effort?: string; ultracode?: boolean } | null {
  const applied = asPlainRecord(asPlainRecord(settings)?.applied)
  if (!applied) {
    return null
  }
  const model = text(applied.model)
  const effort = text(applied.effort)
  return {
    ...(model ? { model } : {}),
    ...(effort ? { effort } : {}),
    ...(typeof applied.ultracode === 'boolean' ? { ultracode: applied.ultracode } : {})
  }
}
