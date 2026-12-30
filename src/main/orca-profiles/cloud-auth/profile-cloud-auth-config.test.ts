import { afterEach, describe, expect, it } from 'vitest'
import { installFakeAppEnvironment } from '../../../../config/scripts/test-runtime/environment/vitest-host-ports-setup'
import {
  allowsPlaintextOrcaCloudSession,
  getOrcaCloudAuthConfig,
  getOrcaPushGatewayUrl,
  isOrcaCloudDevAuthEnabled
} from './profile-cloud-auth-config'

const DEV_OVERRIDES = {
  ORCA_CLOUD_API_URL: 'http://127.0.0.1:8787',
  ORCA_CLOUD_CLIENT_ID: 'local-client',
  ORCA_CLOUD_DEV_AUTH: '1',
  ORCA_CLOUD_ALLOW_PLAINTEXT_SESSION: '1'
}

describe('Orca cloud auth config read from the installed app environment', () => {
  afterEach(() => installFakeAppEnvironment())

  it('refuses dev auth, plaintext sessions and HTTP endpoints in a packaged host', () => {
    installFakeAppEnvironment({ isPackaged: () => true })

    expect(isOrcaCloudDevAuthEnabled(DEV_OVERRIDES)).toBe(false)
    expect(allowsPlaintextOrcaCloudSession(DEV_OVERRIDES)).toBe(false)
    expect(getOrcaCloudAuthConfig(DEV_OVERRIDES)).toEqual({
      configured: false,
      setupMessage: 'Axiom Agents Cloud sign-in is not configured for this build.'
    })
    expect(getOrcaPushGatewayUrl({ ORCA_PUSH_GATEWAY_URL: 'http://127.0.0.1:9000' })).toBe(
      'https://push.onorca.dev'
    )
    // Axiom fork: there is no default account service.
    expect(getOrcaCloudAuthConfig({})).toMatchObject({ configured: false })
  })

  it('never sends relay or sign-in traffic to the upstream cloud', () => {
    const env = {
      ORCA_CLOUD_API_URL: 'https://cloud.example.com/api',
      ORCA_CLOUD_CLIENT_ID: 'own'
    }
    for (const relay of [undefined, 'https://relay.onorca.dev']) {
      expect(getOrcaCloudAuthConfig({ ...env, ORCA_RELAY_URL: relay }, true, false)).toMatchObject({
        configured: true,
        config: { relayDirectorUrl: 'https://cloud.example.com' }
      })
    }
    for (const override of [
      { ORCA_CLOUD_API_URL: 'https://login.onorca.dev' },
      { ORCA_CLOUD_AUTHORIZE_URL: 'https://login.onorca.dev/v1/desktop/auth/authorize' },
      { ORCA_CLOUD_AUTH_URL: 'https://login.onorca.dev' }
    ]) {
      expect(getOrcaCloudAuthConfig({ ...env, ...override }, true, false)).toMatchObject({
        configured: false
      })
    }
  })

  it('ignores ORCA_CLOUD_* env overrides in a packaged managed host', () => {
    installFakeAppEnvironment({ isPackaged: () => true })

    expect(
      getOrcaCloudAuthConfig(
        {
          ORCA_CLOUD_API_URL: 'https://spoofed.example.com',
          ORCA_CLOUD_CLIENT_ID: 'spoofed-client'
        },
        true,
        true
      )
    ).toMatchObject({ configured: false })
  })
})
