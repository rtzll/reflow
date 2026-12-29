// Start the showcase, then run pnpm --filter @reflow/web og:image [origin].
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const origin = process.argv[2] ?? 'http://127.0.0.1:44100'
const output = fileURLToPath(new URL('../app/public/og.png', import.meta.url))
const browser = await chromium.launch({ args: ['--mute-audio'] })
try {
  const page = await browser.newPage({
    viewport: { width: 1900, height: 980 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  await page.goto(`${origin}/?theme=light&accent=blue`, { waitUntil: 'networkidle' })
  await page.locator('.rf-segmented-thumb').first().waitFor()
  await page.addStyleTag({
    content: `
    #poster {
      position: fixed; inset: 0 auto auto 0; z-index: 9999;
      width: 1200px; height: 630px; overflow: hidden;
      display: grid; place-content: center; justify-items: center;
      background: radial-gradient(ellipse at center, #fff 16%, #f8faff 60%, #e9efff);
      font-family: var(--rf-font); color: #141622;
    }
    #poster::before {
      content: ""; position: absolute; inset: 0;
      background: radial-gradient(#6078a540 1.15px, transparent 1.35px) center/24px 24px;
      mask-image: radial-gradient(ellipse at center, transparent 25%, #000 80%);
    }
    #poster .name {
      display: flex; align-items: center; gap: 22px;
      font-size: 137px; font-weight: 660; line-height: 1.1; letter-spacing: -.044em;
    }
    #poster .name img { width: 118px; height: 118px }
    #poster .caption { margin-top: 12px; font-size: 40px; line-height: 1.25; letter-spacing: -.028em; color: #515668; font-weight: 450 }
    #poster .sample { position: absolute; width: max-content; display: flex; align-items: center }
    #poster .switch { filter: drop-shadow(0 2px 3px #3150c526) }
    #poster .keys .rf-kbd { color: #22232a; background: white; box-shadow: inset 0 0 0 .4px #d8dce6, 0 1px #d8dfeb, 0 2px 4px #23385a16 }
    #poster .rf-segmented-track { background: #e9ecf4; box-shadow: inset 0 0 0 .5px #2535530a, 0 2px 4px #23385a08 }
    #poster .rf-avatar-group { --rf-bg: #fff; filter: drop-shadow(0 2px 2px #23385a12) }
    #poster .slider { width: 190px; --rf-active: #c6d9ff; --rf-hover: #e7ebf3; --rf-muted: #2b3f63 }
    #poster .slider .rf-slider { width: 100%; background:#fff; border-radius: var(--rf-item-radius); box-shadow:0 2px 6px #23385a0d }
    #poster .chart { background: #fff; box-shadow: 0 0 0 .6px #23385a0d, 0 4px 14px #23385a12; padding: 11px; border-radius: 12px }
    #poster .pointer { position: absolute; top: 106px; left: 550px; filter: drop-shadow(0 3px 4px #15234837) }
  `,
  })
  await page.evaluate(async () => {
    const poster = document.createElement('div')
    poster.id = 'poster'
    poster.innerHTML = `<div class="name"><img alt="">Reflow</div>
      <div class="caption">Fluid components for Remix.</div>`
    const mark = poster.querySelector('img')!
    mark.src = document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href

    // Keep the gallery's controls, font, and selected states at card scale.
    function place(
      name: string,
      selector: string,
      x: number,
      y: number,
      scale: number,
      degrees: number,
    ) {
      const source = document.querySelector(selector)
      if (!source) throw new Error(`Missing showcase example: ${selector}`)
      const frame = document.createElement('div')
      frame.className = `sample ${name}`
      frame.style.cssText = `left:${x}px; top:${y}px; transform:translate(-50%,-50%) rotate(${degrees}deg) scale(${scale})`
      frame.append(source.cloneNode(true))
      poster.append(frame)
    }
    place('switch', '[data-component="switch"] .rf-switch', 164, 134, 4.4, -12)
    place('period', '[data-component="segmented-control"] .rf-segmented', 595, 96, 1.97, -3)
    place('people', '[data-component="avatar"] .rf-avatar-group', 1025, 135, 1.98, 9)
    place('chart', '[data-component="sparkline"] .rf-sparkline', 197, 487, 1.67, -4)
    place(
      'slider',
      '[data-component="slider"] .rf-slider[data-variant="scrubber"]',
      623,
      535,
      2.1,
      3,
    )
    place('keys', '[data-component="kbd"] .rf-kbd-group', 1021, 485, 4.18, -10)
    poster.querySelector('.rf-choice-label')?.remove()
    poster.insertAdjacentHTML(
      'beforeend',
      `<svg class="pointer" width="46" height="55" viewBox="0 0 46 55">
      <path d="M5 5L39 29L24 31L17 46Z" fill="#17181e" stroke="white" stroke-width="4" stroke-linejoin="round"/>
    </svg>`,
    )
    document.body.append(poster)
    await Promise.all([...poster.querySelectorAll('img')].map((img) => img.decode()))
    await document.fonts.ready
  })
  await page.locator('#poster').screenshot({ path: output, scale: 'css', animations: 'disabled' })
} finally {
  await browser.close()
}
