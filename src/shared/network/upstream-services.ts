import { parsePluginGitUrl } from '../plugins/installation/plugin-git-url'

// Axiom fork: nothing may reach Orca's or Lovecast's servers; one list keeps upstream merges small.
const UPSTREAM_DOMAINS = ['orca.dev', 'onorca.dev', 'stably.ai']
const UPSTREAM_GITHUB_HOSTS = ['github.com', 'api.github.com', 'raw.githubusercontent.com']

export const UPSTREAM_SERVICES_OFF = 'Upstream services are turned off in Axiom Agents'

export function assertNotUpstreamService(url: string): void {
  if (isUpstreamServiceUrl(url)) {
    throw new TypeError(UPSTREAM_SERVICES_OFF)
  }
}

/** The same test for every spelling of a Git remote (https, ssh, `git@host:owner/repo`). */
export function isUpstreamGitUrl(url: string): boolean {
  const parsed = parsePluginGitUrl(url)
  if (!parsed) {
    return false
  }
  const host = parsed.host.replace(/^(ssh|www)\./, '')
  return isUpstreamServiceUrl(`https://${host}/${parsed.segments.join('/')}`)
}

export function isUpstreamServiceUrl(rawUrl: string): boolean {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return false
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (UPSTREAM_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return true
  }
  return UPSTREAM_GITHUB_HOSTS.includes(host) && /^\/(repos\/)?stablyai(\/|$)/i.test(url.pathname)
}
