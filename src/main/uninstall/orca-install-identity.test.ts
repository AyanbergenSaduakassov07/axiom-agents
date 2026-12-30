import { describe, expect, it } from 'vitest'
import { resolveOrcaInstallIdentity } from './orca-install-identity'

describe('resolveOrcaInstallIdentity', () => {
  it("never offers to remove upstream's Homebrew cask", async () => {
    const identity = await resolveOrcaInstallIdentity({
      platform: 'darwin',
      isPackaged: true,
      exePath: '/Applications/Axiom Agents.app/Contents/MacOS/Orca',
      homeDir: '/Users/test',
      env: {},
      linuxPackageType: null,
      exists: async () => true,
      readText: async () => null,
      listDir: async () => []
    })
    expect(identity.installKind).toBe('mac-app')
    expect(identity.removeAppCommand).toBeNull()
  })
})
