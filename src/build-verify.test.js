// Phase F: build-verification test.
// Runs a REAL production build with the PWA plugin ENABLED (VITEST env unset so
// vite.config.js activates VitePWA), then asserts the offline artifacts exist
// and the manifest is correct.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const root = process.cwd()
const dist = join(root, 'dist')
const viteBin = join(root, 'node_modules', 'vite', 'bin', 'vite.js')

function runBuild() {
  rmSync(dist, { recursive: true, force: true })
  const env = { ...process.env }
  delete env.VITEST // critical: lets vite.config.js enable VitePWA
  execFileSync(process.execPath, [viteBin, 'build'], {
    cwd: root,
    env,
    stdio: 'pipe'
  })
}

describe('PWA production build', () => {
  beforeAll(() => {
    runBuild()
  })

  it('emits index.html and the service worker', () => {
    expect(existsSync(join(dist, 'index.html'))).toBe(true)
    expect(existsSync(join(dist, 'sw.js'))).toBe(true)
  })

  it('emits a web manifest with correct name and icons', () => {
    const manifestPath = join(dist, 'manifest.webmanifest')
    expect(existsSync(manifestPath)).toBe(true)
    const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
    expect(manifest.name).toContain('溫習')
    expect(manifest.display).toBe('standalone')
    expect(manifest.icons.length).toBeGreaterThanOrEqual(2)
    // every declared icon must actually be present in dist
    for (const icon of manifest.icons) {
      expect(existsSync(join(dist, icon.src))).toBe(true)
    }
  })

  it('precaches the app shell (JS/CSS) for offline use', () => {
    const sw = readFileSync(join(dist, 'sw.js'), 'utf8')
    // workbox precache url list should reference the hashed js & css assets
    expect(sw).toMatch(/\.js/)
    expect(sw).toMatch(/\.css/)
  })
})
