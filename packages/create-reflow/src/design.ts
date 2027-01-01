// Shared by the showcase and the generator. Keep this module browser-safe.
export const applicationNames = ['chat', 'issues', 'admin', 'review'] as const
export const templateNames = ['starter', 'form', 'auth', 'minimal', ...applicationNames] as const
export type TemplateName = (typeof templateNames)[number]

export const accents = {
  red: ['#E7000B', '#FF6467'],
  orange: ['#F54900', '#FF8904'],
  amber: ['#E17100', '#FFB900'],
  yellow: ['#D08700', '#FDC700'],
  lime: ['#5EA500', '#9AE600'],
  green: ['#00A63E', '#05DF72'],
  emerald: ['#009966', '#00D492'],
  teal: ['#009689', '#00D5BE'],
  cyan: ['#0092B8', '#00D3F2'],
  sky: ['#0084D1', '#00BCFF'],
  blue: ['#6B97FF', '#6B97FF'],
  indigo: ['#4F39F6', '#7C86FF'],
  violet: ['#7F22FE', '#A684FF'],
  purple: ['#9810FA', '#C27AFF'],
  fuchsia: ['#C800DE', '#ED6AFF'],
  pink: ['#E60076', '#FB64B6'],
  rose: ['#EC003F', '#FF637E'],
} as const

export const designOptions = {
  theme: ['system', 'light', 'dark'],
  accent: Object.keys(accents),
  shape: ['sharp', 'rounded', 'pill'],
  density: ['default', 'compact'],
  hover: ['fluid', 'standard'],
  font: ['inter', 'geist-serif'],
  fontWeight: ['auto', '100', '200', '300', '400', '500', '600', '700', '800', '900', '1000'],
}
type Key = keyof typeof designOptions
export type Design = Record<Key, string>
const keys = Object.keys(designOptions) as Key[]
const defaults: Design = {
  theme: 'system',
  accent: 'blue',
  shape: 'rounded',
  density: 'default',
  hover: 'fluid',
  font: 'inter',
  fontWeight: 'auto',
}
const flag = (key: Key) => (key === 'fontWeight' ? 'font-weight' : key)

export function validDesignValue(key: Key, value: string) {
  return (
    designOptions[key].includes(value) ||
    (key === 'accent' && /^#[a-fA-F0-9]{6}$/.test(value)) ||
    (key === 'font' && /^google:[A-Za-z0-9][A-Za-z0-9 .'-]{0,99}$/.test(value))
  )
}

export function readDesign(input: Partial<Design>): Design {
  const design = { ...defaults }
  for (const key of keys) {
    const value = input[key]
    if (value === undefined) continue
    if (!validDesignValue(key, value)) {
      const extra = key === 'accent' ? ', #RRGGBB' : key === 'font' ? ', google:Family' : ''
      throw new Error(`Invalid --${flag(key)}. Choose ${designOptions[key].join(', ')}${extra}.`)
    }
    design[key] = value
  }
  return design
}

export function accentCss(value: string) {
  if (/^#[a-fA-F0-9]{6}$/.test(value)) return value
  const [light, dark] = accents[value as keyof typeof accents] ?? accents.blue
  return `light-dark(${light}, ${dark})`
}

export function designCommand(design: Design, template: string) {
  const flags = keys.flatMap((key) => {
    const value = design[key]
    if (key !== 'font' && value === defaults[key]) return []
    // Both custom colors and multi-word font names need shell quoting.
    return [`--${flag(key)}`, /^[\w-]+$/.test(value) ? value : `"${value}"`]
  })
  return ['pnpm create @rtzll/reflow my-app', '--template', template, ...flags].join(' ')
}

export function exportDesign(design: Design) {
  const { theme, density, shape, hover, accent, font, fontWeight } = design
  const attributes = `data-theme="${theme}" data-density="${density}" data-shape="${shape}" data-hover="${hover}"`
  const family = font.startsWith('google:') ? font.slice(7) : ''
  const heading = family
    ? `"${family}", var(--rf-font)`
    : font === 'geist-serif'
      ? '"Geist Serif", Georgia, serif'
      : 'var(--rf-font)'
  const google = family
    ? `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replaceAll('%20', '+')}${fontWeight === 'auto' ? '' : `:wght@${fontWeight}`}&display=swap`
    : ''
  const css = `:root {
  --rf-accent: ${accentCss(accent)};
  --rf-font: "Inter", system-ui, sans-serif;
  --rf-heading-font: ${heading};${fontWeight === 'auto' ? '' : `\n  --rf-heading-weight: ${fontWeight};`}
}

:where(h1, h2, h3, h4, h5, h6) {
  font-family: var(--rf-heading-font);
  font-weight: var(--rf-heading-weight, 700);
}`
  const html = `<html lang="en" ${attributes}>${google ? `\n<!-- In <head> -->\n<link rel="stylesheet" href="${google}" />` : ''}`
  return { attributes, css, google, snippet: `${html}\n\n/* App CSS, after Reflow */\n${css}` }
}
