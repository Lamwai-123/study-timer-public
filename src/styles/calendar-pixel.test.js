import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const raw = readFileSync(join(process.cwd(), 'src/styles/main.css'), 'utf8')
const css = raw.replace(/\/\*[\s\S]*?\*\//g, ' ')

function themeVarMap(selector) {
  const re = new RegExp(
    selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\{([^}]*)\\}'
  )
  const m = css.match(re)
  const map = {}
  if (!m) return map
  for (const decl of m[1].split(';')) {
    const [k, v] = decl.split(':')
    if (k && v && k.trim().startsWith('--')) map[k.trim()] = v.trim()
  }
  return map
}
const pixelVars = themeVarMap("html[data-theme='pixel']")
const lightVars = themeVarMap(':root')

function parseRules(src) {
  const rules = []
  const re = /([^{}]+)\{([^{}]+)\}/g
  let m
  while ((m = re.exec(src))) rules.push({ selector: m[1].trim(), body: m[2] })
  return rules
}
const allRules = parseRules(css)

function resolveColor(value, vars) {
  const v = value.trim()
  const m = v.match(/^var\((--[\w-]+)\)$/)
  if (m) return vars[m[1]] || v
  return v
}
function toRgb(hex) {
  let c = hex.replace('#', '').trim()
  if (c.length === 3) c = c.split('').map((x) => x + x).join('')
  return [
    parseInt(c.substr(0, 2), 16),
    parseInt(c.substr(2, 2), 16),
    parseInt(c.substr(4, 2), 16)
  ]
}
function luminance(value) {
  const v = resolveColor(value, pixelVars)
  const [r, g, b] = toRgb(v)
  const f = (x) => {
    x /= 255
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)
  }
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b)
}
function colorOf(body) {
  const m = body.match(/color:\s*([^;]+);/)
  return m ? m[1].trim() : null
}

const pixelCalRules = allRules.filter(
  (r) => r.selector.includes("data-theme='pixel'") && r.selector.includes('.cal-')
)

function findPixelCal(target) {
  return pixelCalRules.find((r) =>
    r.selector.split(',').map((s) => s.trim()).includes(target)
  )
}

describe('calendar pixel theme text is light/white', () => {
  it('has pixel-theme overrides for the calendar text elements', () => {
    expect(pixelCalRules.length).toBeGreaterThanOrEqual(8)
    expect(findPixelCal("html[data-theme='pixel'] .cal-cell")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-cell .d")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-cell .t")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-cell.lvl2")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-cell.lvl3")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-title")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-stats .v")).toBeTruthy()
    expect(findPixelCal("html[data-theme='pixel'] .cal-detail")).toBeTruthy()
  })

  it('every pixel-theme calendar text rule resolves to a light color', () => {
    for (const r of pixelCalRules) {
      const col = colorOf(r.body)
      if (col) {
        expect(
          luminance(col),
          `rule "${r.selector}" color ${col} is too dark`
        ).toBeGreaterThan(0.3)
      }
    }
  })

  it('base cal-cell text is white-ish in pixel theme', () => {
    const rule = findPixelCal("html[data-theme='pixel'] .cal-cell")
    const col = colorOf(rule.body)
    expect(col).not.toBeNull()
    expect(luminance(col)).toBeGreaterThan(0.5)
  })

  it('heat cells lvl2/lvl3/lvl4 use light text in pixel theme', () => {
    for (const lvl of ['lvl2', 'lvl3', 'lvl4']) {
      const rule = findPixelCal(`html[data-theme='pixel'] .cal-cell.${lvl}`)
      const col = colorOf(rule.body)
      expect(col, `missing color for ${lvl}`).not.toBeNull()
      expect(luminance(col)).toBeGreaterThan(0.5)
    }
  })

  it('light theme still keeps dark text on lvl2 (contrast preserved)', () => {
    const base = allRules.find((r) => r.selector === '.cal-cell.lvl2')
    const col = colorOf(base.body)
    expect(col).not.toBeNull()
    const v = resolveColor(col, lightVars)
    const [r, g, b] = toRgb(v)
    const lum = 0.2126 * (r / 255) + 0.7152 * (g / 255) + 0.0722 * (b / 255)
    expect(lum).toBeLessThan(0.3)
  })
})
