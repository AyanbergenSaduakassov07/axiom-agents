import { afterEach, describe, expect, it, vi } from 'vitest'
import { refreshModelRequirementsOnDemand } from '../agent-cli-update/agent-cli-model-requirements'
import { fetchGitHubPublicApiJson } from '../github/api/github-release-fetch'
import { listReleaseBuilds } from '../updater/releases/updater-release-builds'
import { getMainHttpClient, setMainHttpClient } from './http-client'

// Catches requests (and GitHub tokens) leaving for the upstream vendor from direct client callers.
describe('main HTTP client', () => {
  afterEach(() => {
    setMainHttpClient(null)
    vi.unstubAllEnvs()
  })

  function install() {
    const fetch = vi.fn(async () => new Response('{}'))
    setMainHttpClient({ fetch, proxySession: () => null })
    return fetch
  }

  it('refuses upstream URLs before the transport and passes the rest', async () => {
    const fetch = install()
    vi.stubEnv('GH_TOKEN', 'secret')

    await expect(
      fetchGitHubPublicApiJson('https://api.github.com/repos/stablyai/orca/releases')
    ).rejects.toThrow('Upstream services are turned off')
    await expect(listReleaseBuilds('stable')).rejects.toThrow('Upstream services are turned off')
    const { list } = await refreshModelRequirementsOnDemand()

    expect(list.models.length).toBeGreaterThan(0)
    expect(fetch).not.toHaveBeenCalled()
    await getMainHttpClient().fetch('https://api.github.com/repos/someone/project')
    expect(fetch).toHaveBeenCalledOnce()
  })
})
