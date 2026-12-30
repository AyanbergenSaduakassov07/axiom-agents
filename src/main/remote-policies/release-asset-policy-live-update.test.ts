import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  readCachedReleaseAssetPolicy,
  readCachedReleaseAssetPolicyAsync,
  ReleaseAssetPolicyLiveUpdater,
  type ReleaseAssetPolicySpec
} from './release-asset-policy-live-update'

type Policy = { revision: number }

const parse = (text: string) => ({ ok: true as const, policy: JSON.parse(text) as Policy })

// Catches the upstream vendor switching this build's runtime behaviour, live or from an old cache.
describe('release asset policy source', () => {
  let userDataPath: string

  beforeEach(async () => {
    userDataPath = await mkdtemp(join(tmpdir(), 'axiom-policy-'))
    await writeFile(join(userDataPath, 'p.json'), '{"revision":3}')
  })
  afterEach(() => rm(userDataPath, { recursive: true, force: true }))

  async function run(spec: ReleaseAssetPolicySpec<Policy>) {
    const fetch = vi.fn(async () => new Response('{"revision":4}'))
    const onFetched = vi.fn()
    const updater = new ReleaseAssetPolicyLiveUpdater(spec, {
      userDataPath,
      appVersion: '1.0.0',
      isPackaged: true,
      fetch,
      onFetched
    })
    const cached = [
      readCachedReleaseAssetPolicy(spec, userDataPath, '1.0.0'),
      await readCachedReleaseAssetPolicyAsync(spec, userDataPath, '1.0.0')
    ]
    await updater.start()
    updater.stop()
    return { fetch, onFetched, cached }
  }

  it('neither downloads nor applies an upstream policy', async () => {
    for (const spec of [
      { name: 'p', maxBytes: 100, parse, releaseTag: 'p', assetName: 'p.json' },
      {
        name: 'p',
        maxBytes: 100,
        parse,
        assetUrl: 'https://raw.githubusercontent.com/stablyai/orca/main/p.json'
      }
    ]) {
      const { fetch, onFetched, cached } = await run(spec)
      expect(cached).toEqual([null, null])
      expect(fetch).not.toHaveBeenCalled()
      expect(onFetched).not.toHaveBeenCalled()
    }
  })

  it('still serves a policy published elsewhere', async () => {
    const { fetch, cached } = await run({
      name: 'p',
      maxBytes: 100,
      parse,
      assetUrl: 'https://policy.example.com/p.json'
    })
    expect(cached).toEqual([{ revision: 3 }, { revision: 3 }])
    expect(fetch).toHaveBeenCalledOnce()
  })
})
