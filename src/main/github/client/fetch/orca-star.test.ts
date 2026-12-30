import { expect, it, vi } from 'vitest'

const ghExecFileAsync = vi.hoisted(() => vi.fn())
vi.mock('../../../git/command-runner/hosted-cli/gh-exec-file', () => ({ ghExecFileAsync }))

import { checkOrcaStarred } from './orca-star'

// Catches the user's GitHub account being queried about the upstream repository unprompted.
it('does not ask GitHub whether the user starred upstream', async () => {
  await expect(checkOrcaStarred()).resolves.toBeNull()
  expect(ghExecFileAsync).not.toHaveBeenCalled()
})
