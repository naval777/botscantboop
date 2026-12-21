// Rebuild the social previews against the local Vite server.
import { chromium } from 'playwright'
const browser = await chromium.launch()
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 800 },
    deviceScaleFactor: 2,
    reducedMotion: 'reduce',
  })
  await page.goto('http://localhost:5173/')
  await page.waitForSelector('.target')
  await page.evaluate(async () => document.fonts.ready)
  await page.waitForFunction(() => document.querySelector('.ticker strong')?.textContent !== '…')
  await page.screenshot({ path: 'docs/game.png' })
  await page.setViewportSize({ width: 1200, height: 630 })
  await page.addStyleTag({
    content: `
    :root {--unit:9px}
    header, footer, .prompt, .roundHint, .playTag, .picker, .bubble {display:none}
    .stage { margin-top:40px }
  `,
  })
  for (const [i, key] of ['cat', 'bell', 'arcade', 'stamp'].entries()) {
    await page
      .locator('.picker button')
      .nth(i)
      .evaluate((button) => button.click())
    await page.locator('.target .' + key).waitFor()
    await page.screenshot({ path: 'public/share/' + key + '.png' })
  }
  const favicon = await page.locator('.picker .cat').evaluate((el) => {
    const icon = el.cloneNode(true)
    icon.querySelectorAll('.happyEye').forEach((path) => path.remove())
    return new XMLSerializer().serializeToString(icon)
  })
  const { writeFile } = await import('node:fs/promises')
  await writeFile('public/cat.svg', favicon)

  await page.goto('http://localhost:5173/c')
  await page.waitForSelector('.registry')
  const seal = await page
    .locator('.bureauBrand svg')
    .evaluate((el) => new XMLSerializer().serializeToString(el))
  await writeFile('public/inspector.svg', seal)
  await page.addStyleTag({
    content: `
    .bureauHead, .bureauFoot, .registry form, .registry a {display:none}
    .registry p {font-size:24px}
    .registry .typeLabel {font-size:20px}
  `,
  })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: 'public/share/department.png', scale: 'css' })
} finally {
  await browser.close()
}
