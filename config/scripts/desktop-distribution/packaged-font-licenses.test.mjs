import { readdirSync, readFileSync, statSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '../../..')
const config = createRequire(import.meta.url)('../../electron-builder.config.cjs')

function shippedLicenseTexts(resources) {
  return resources
    .filter(({ to }) => to.startsWith('licenses/fonts'))
    .flatMap(({ from, filter }) => {
      const source = join(root, from)
      if (statSync(source).isFile()) {
        return [readFileSync(source, 'utf8')]
      }
      const excluded = (filter ?? []).filter((f) => f.startsWith('!')).map((f) => f.slice(1))
      const suffix = filter?.find((f) => f.startsWith('*'))?.slice(1) ?? ''
      return readdirSync(source)
        .filter((name) => name.endsWith(suffix) && !excluded.includes(name))
        .map((name) => readFileSync(join(source, name), 'utf8'))
    })
}

describe('packaged font licences', () => {
  it.each(['mac', 'win', 'linux'])('%s ships the full licence text of every bundled font', (os) => {
    const texts = shippedLicenseTexts(config[os].extraResources)
    // Copyright lines identify each notice; the OFL's closing words prove the text is complete.
    for (const holder of [
      'The Geist Project Authors (https://github.com/vercel/geist-font)',
      'The Geist Project Authors (https://github.com/vercel/geist-font.git)',
      'The Fira Code Project Authors',
      'The JetBrains Mono Project Authors',
      'The Noto Project Authors',
      'Ryan McIntyre'
    ]) {
      const notice = texts.find((text) => text.includes(holder))
      expect(notice, holder).toContain('SIL OPEN FONT LICENSE Version 1.1')
      expect(notice, holder).toContain('OTHER DEALINGS IN THE FONT SOFTWARE.')
    }
    const symbols = texts.find((text) => text.startsWith('Symbols Nerd Font Mono'))
    expect(symbols).toContain('Attribution 4.0 International')
    expect(symbols).toContain('END OF TERMS AND CONDITIONS')
    expect(texts.some((text) => text.includes('Khan Academy'))).toBe(true)
  })
})
