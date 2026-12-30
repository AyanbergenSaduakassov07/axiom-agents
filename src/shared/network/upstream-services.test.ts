import { describe, expect, it } from 'vitest'
import { isUpstreamServiceUrl } from './upstream-services'

// Catches data leaving for the upstream vendor's servers.
describe('isUpstreamServiceUrl', () => {
  it('blocks every upstream origin', () => {
    for (const url of [
      'https://orca.dev/v1/feedback',
      'https://relay-c1.onorca.dev./x',
      'wss://relay.onorca.dev',
      'https://api.github.com/repos/stablyai/orca',
      'https://github.com/stablyai/orca/releases.atom'
    ]) {
      expect(isUpstreamServiceUrl(url), url).toBe(true)
    }
  })

  it('leaves everything else alone', () => {
    for (const url of [
      'https://github.com/AyanbergenSaduakassov07/axiom-orca',
      'https://notorca.dev',
      'http://127.0.0.1:3000',
      'not a url'
    ]) {
      expect(isUpstreamServiceUrl(url), url).toBe(false)
    }
  })
})
