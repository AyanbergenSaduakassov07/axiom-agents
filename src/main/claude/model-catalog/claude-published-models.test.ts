import { expect, it } from 'vitest'
import { withPublishedClaudeModels } from './claude-published-models'

const listed = [
  { id: 'claude-opus-5-4', label: 'Opus 5.4', isDefault: true, efforts: [] },
  { id: 'claude-sonnet-5-4', label: 'Sonnet 5.4', isDefault: false, efforts: [] }
]
const rows = (version: string | null) =>
  withPublishedClaudeModels(listed, version).map(({ id }) => id)

it('offers no model the running Claude is too old for', () => {
  expect(rows('2.1.289')).not.toContain('claude-fable-5-2')
  expect(rows(null)).not.toContain('claude-fable-5-2')
  expect(rows('2.1.290')).toContain('claude-fable-5-2')
})
