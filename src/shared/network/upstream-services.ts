// Axiom fork: nothing may reach Orca's or Lovecast's servers; one list keeps upstream merges small.
const UPSTREAM_DOMAINS = ['orca.dev', 'onorca.dev', 'stably.ai']
const UPSTREAM_GITHUB_HOSTS = ['github.com', 'api.github.com', 'raw.githubusercontent.com']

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
