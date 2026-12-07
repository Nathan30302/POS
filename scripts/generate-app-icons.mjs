/**
 * Renders the chosen Tilsy monogram (public/favicon.svg geometry) into the
 * raster app icons: a full-bleed navy square with the mark centred inside a
 * safe zone, so iOS and Android masks never clip the T or the teal cut.
 *
 * Run: node scripts/generate-app-icons.mjs
 */
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = join(__dirname, '..')
const favicon = readFileSync(join(root, 'public', 'favicon.svg'), 'utf8')

// The two monogram paths live inside the 64×64 favicon. Pull them out so the
// icon can draw its own full-bleed background instead of the rounded tile.
const paths = [...favicon.matchAll(/<path[^>]*\/>/g)].map((m) => m[0])
if (paths.length < 2) throw new Error('favicon.svg: expected the T and teal cut paths')

// Mark bounding box in the 64-unit viewBox is roughly x 12–53, y 10–59.
// Scale it to ~60% of the icon and centre it.
const SAFE = 0.94
const markSvg = (size) => `<!doctype html>
<html><head><style>html,body{margin:0;padding:0;background:transparent}svg{display:block}</style></head>
<body>
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
  <rect width="64" height="64" fill="#0B1830"/>
  <g transform="translate(32 32) scale(${SAFE}) translate(-32.5 -34.5)">
    ${paths.join('\n    ')}
  </g>
</svg>
</body></html>`

const targets = [
  { size: 180, out: join(root, 'public', 'apple-touch-icon.png') },
  { size: 512, out: join(root, 'public', 'brand', 'tilsy-app-icon-512.png') },
]

// Uses the Playwright-installed headless shell. Set PLAYWRIGHT_CHROME_PATH to
// override when the bundled browser is missing.
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROME_PATH || undefined,
})
try {
  for (const { size, out } of targets) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
    await page.setContent(markSvg(size))
    const png = await page.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: size, height: size },
      omitBackground: false,
    })
    writeFileSync(out, png)
    await page.close()
    console.log('Wrote', out, `(${size}×${size})`)
  }
} finally {
  await browser.close()
}
