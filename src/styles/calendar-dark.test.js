import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const raw = readFileSync(join(process.cwd(), 'src/styles/main.css'), 'utf8')
// Strip CSS comments so they are not absorbed into selector strings.
const css = raw.replace(/\/\*[\s\S]*?\*\//g, ' ')

// ---- parse :root variable maps for both themes ----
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
const lightVars = themeVarMap(':root')
const darkVars = themeVarMap(":root[data-theme='dark']")

// ---- parse all top-level CSS rules (selector + body) ----
function parseRules(src) {
  const rules = []
  const re = /([^{}]+)\{([^{}]+)\}/g
  let m
  while ((m = re.exec(src))) rules.push({ selector: m[1].trim(), body: m[2] })
  return rules
}
const allRules = parseRules(css)

// ---- color helpers ----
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
// sRGB relative luminance (0 = black, 1 = white)
function luminance(value) {
  const v = resolveColor(value, darkVars)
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

// dark-theme calendar text rules
const darkCalRules = allRules.filter(
  (r) => r.selector.includes("data-theme='dark'") && r.selector.includes('.cal-')
)

// Match a rule whose (comma-separated) selector list contains `target`.
function findDarkCal(target) {
  return darkCalRules.find((r) =>
    r.selector.split(',').map((s) => s.trim()).includes(target)
  )
}

describe('calendar dark theme text is light/white', () => {
  it('has dark-theme overrides for the calendar text elements', () => {
    expect(darkCalRules.length).toBeGreaterThanOrEqual(8)
    expect(findDarkCal("html[data-theme='dark'] .cal-cell")).toBeTruthy()
    expect(findDarkCal("html[data-theme='dark'] .cal-cell .d")).toBeTruthy()
    expect(findDarkCal("html[data-theme='dark'] .cal-cell .t")).toBeTruthy()
    expect(
      findDarkCal("html[data-theme='dark'] .cal-cell.lvl2")
    ).toBeTruthy()
    expect(
      findDarkCal("html[data-theme='dark'] .cal-cell.lvl3")
    ).toBeTruthy()
    expect(findDarkCal("html[data-theme='dark'] .cal-title")).toBeTruthy()
    expect(findDarkCal("html[data-theme='dark'] .cal-stats .v")).toBeTruthy()
    expect(findDarkCal("html[data-theme='dark'] .cal-detail")).toBeTruthy()
  })

  it('every dark-theme calendar text rule resolves to a light (non-dark) color', () => {
    for (const r of darkCalRules) {
      const col = colorOf(r.body)
      if (col) {
        // 0.3 cleanly separates light text (>= ~0.32) from black text (~0.02)
        expect(
          luminance(col),
          `rule "${r.selector}" color ${col} is too dark`
        ).toBeGreaterThan(0.3)
      }
    }
  })

  it('base cal-cell text is white-ish in dark theme', () => {
    const rule = findDarkCal("html[data-theme='dark'] .cal-cell")
    const col = colorOf(rule.body)
    expect(col).not.toBeNull()
    expect(luminance(col)).toBeGreaterThan(0.5)
  })

  it('heat cells lvl2/lvl3/lvl4 use light text in dark theme', () => {
    for (const lvl of ['lvl2', 'lvl3', 'lvl4']) {
      const rule = findDarkCal(`html[data-theme='dark'] .cal-cell.${lvl}`)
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
