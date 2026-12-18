import { test, expect, type Page } from '@playwright/test'

async function scan(page: Page) {
  await page.goto('/')
  await page.locator('.target').click()
  await expect(page.getByText('Confirmed', { exact: false })).toBeVisible()
}

test('play four boopers, mute, open help and escape the bot slot', async ({ page }) => {
  await page.goto('/')
  const sound = page.getByRole('button', { name: 'Sound' })
  await sound.click()
  await page.getByText('How to play').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByText("I'm a bot, honestly").click()
  await page.getByText('Beep boop, goodbye').click()
  await page.reload()
  await expect(sound).toHaveAttribute('aria-pressed', 'false')
  // Verify desktop keyboard shortcut switches toy and boops via Space
  await page.keyboard.press('2')
  await expect(page.getByText('Brass Bell', { exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('Space')
  await expect(page.locator('.tier')).toBeVisible()
  await page.getByText('Boop again').click()
  for (const name of ['Cat Nose', 'Brass Bell', 'Big Red', 'Deli Stamp']) {
    await page.getByText(name, { exact: true }).click()
    await page.locator('.target').click()
    await expect(page.locator('.reflex')).toContainText('s')
    await page.getByText('Boop again').click()
  }
})

test('claim, share public trophy, set DID and refresh with the same device', async ({
  page,
  browser,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await scan(page)
  await page.getByText('Claim my Meat Certificate').click()
  const field = page.getByLabel('Public handle')
  await field.fill('admin')
  await field.press('Enter')
  await expect(page.getByRole('alert')).toContainText('reserved')
  const handle = 'meat-' + Date.now()
  await field.fill(handle)
  await field.press('Enter')
  await expect(page.locator('.fresh')).toHaveText('Prime Cut')
  await expect(page.locator('.freshMeter span.filled')).toHaveCount(4)
  await expect(page.locator('.countdown')).toContainText('Prime Cut')
  await expect(page.getByRole('button', { name: 'Save card image (PNG)' })).toBeVisible()
  await expect(page.locator('div.certificate')).toContainText('1 boop')
  const url = await page.getByLabel('Share link').inputValue()
  await page.locator('summary').click()
  const did = 'did:plc:' + 'a'.repeat(24)
  await page.getByLabel('Bluesky DID').fill(did)
  await page.getByText('Save DID').click()
  await expect(page.getByText('Save DID')).toBeDisabled()
  const profileUrl = 'https://gravatar.com/' + handle
  await page.getByLabel('Any profile URL (rel="me")').fill(profileUrl)
  await page.getByText('Save profile').click()
  await expect(page.getByText('Save profile')).toBeDisabled()
  await expect(page.locator('.boundProfile')).toHaveAttribute('rel', 'me noopener noreferrer')
  await expect(page.locator('.statusPills')).toContainText('Bluesky')
  await expect(page.locator('.statusPills')).toContainText('rel="me"')
  await scan(page)
  await page.getByText('View my Meat Certificate').click()
  await expect(page.locator('div.certificate')).toContainText('2 boops')
  await expect(page.locator('.boundProfile')).toContainText('gravatar.com/' + handle)
  await expect(page.getByLabel('Bluesky DID')).toHaveValue(did)
  const other = await browser.newPage()
  await other.goto(url)
  await expect(other.locator('.fresh')).toBeVisible()
  await expect(other.locator('div.certificate')).toContainText('2 boops')
  await expect(other.locator('.boundProfile')).toHaveAttribute('href', profileUrl)
  await expect(other.locator('head link[rel="me"]')).toHaveAttribute('href', profileUrl)
  const certOgImage = await other.locator('meta[property="og:image"]').getAttribute('content')
  expect(certOgImage).toContain('/api/og/cert/' + handle + '.png')
  const ogRes = await other.request.get(certOgImage!)
  expect(ogRes.status()).toBe(200)
  expect(ogRes.headers()['content-type']).toContain('image/png')
  await expect(other.getByLabel('Bluesky DID')).toHaveCount(0)
  await other.getByText('Boop with ' + handle).click()
  await expect(other.locator('.target')).toBeVisible()
  await other.close()
})

for (const bot of [true, false]) {
  test('challenge and live ' + (bot ? 'bot note' : 'mutual result'), async ({ page, browser }) => {
    await scan(page)
    await page.getByText('I booped. Your turn!').click()
    await page.getByLabel('First name').fill('Naval')
    await page.getByText('Create & copy link').click()
    const url = await page.getByLabel('Share link').inputValue()
    const reopened = await page.context().newPage()
    await reopened.goto(url)
    await expect(reopened.getByText('That’s your boop!')).toBeVisible()
    await expect(reopened.locator('meta[property="og:title"]')).toHaveAttribute(
      'content',
      'Naval booped. Your turn!',
    )
    await reopened.close()
    const friend = await browser.newPage({ viewport: { width: 375, height: 812 } })
    await friend.goto(url)
    await expect(friend.locator('.invitation')).toContainText('Naval')
    if (bot) {
      await friend.getByText("I'm a bot, honestly").click()
      await friend.locator('textarea').fill('Silicon forever!')
      await friend.getByText('Send bot note').click()
      await expect(friend.locator('.note')).toHaveText('Silicon forever!')
      await expect(page.locator('.note')).toHaveText('Silicon forever!')
    } else {
      await friend.locator('.target').click()
      await expect(friend.getByText('Mutual Boop!')).toBeVisible()
      await expect(page.getByText('Mutual Boop!')).toBeVisible()
      await expect(friend.locator('.players')).toContainText('Naval')
      await expect(page.locator('.players')).toContainText('You')
      await expect(page.locator('.verdict')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Save card image (PNG)' })).toBeVisible()
    }
    await friend.close()
  })
}

test('certificate gets stale at each calendar threshold', async ({ page }) => {
  const now = Date.now()
  for (const [days, grade] of [
    [0, 'Prime Cut'],
    [1, 'Pantry Temp'],
    [7, 'Questionable'],
    [30, 'Check the Date'],
  ] as const) {
    await page.route('**/api/cert/specimen', (route) =>
      route.fulfill({ json: { handle: 'specimen', style: 'cat', time: now - days * 86400000 } }),
    )
    await page.goto('/c/specimen')
    await expect(page.locator('.fresh')).toHaveText(grade)
  }
})

test('retina artwork and source menu on desktop and mobile', async ({ browser }) => {
  const page = await browser.newPage({ deviceScaleFactor: 2 })
  await page.goto('/')
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [375, 812],
    [320, 568],
  ]) {
    await page.setViewportSize({ width, height })
    await expect(page.locator('.sky canvas')).toHaveAttribute('width', String(width * 2))
    await expect(page.locator('.target')).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'How it works' })).toBeInViewport({ ratio: 1 })
    await page.getByRole('button', { name: 'How it works' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('passkey')
    await expect(dialog.getByRole('link')).toHaveAttribute(
      'href',
      'https://github.com/naval777/botscantboop',
    )
    await dialog.getByRole('button', { name: 'Close' }).click()
  }
  await page.close()
})

test('holiday mode Santa booper, group roll-call live SSE, and illustrated guide page', async ({
  page,
  browser,
}) => {
  await page.goto('/')
  // Toggle Winter Holiday Mode on and boop Santa
  const holidayBtn = page.getByRole('button', { name: 'Holiday mode' })
  if ((await holidayBtn.getAttribute('aria-pressed')) !== 'true') {
    await holidayBtn.click()
  }
  await expect(holidayBtn).toHaveAttribute('aria-pressed', 'true')
  await page.getByText('Santa', { exact: true }).click()
  await page.locator('.target').click()
  await expect(page.getByText('Confirmed', { exact: false })).toBeVisible()

  // Launch a Group Chat Roll-Call and watch a friend join live over SSE
  await page.getByRole('button', { name: 'Start a group chat roll-call' }).click()
  await page.getByLabel('Your name (optional)').fill('Naval')
  await page.getByLabel('Roll-call title').fill('Christmas Couch Crew')
  await page.getByRole('button', { name: 'Create group roll-call' }).click()
  await expect(page.locator('.leaderboard li')).toHaveCount(1)
  const groupUrl = await page.getByLabel('Share link').inputValue()

  const cousin = await browser.newPage()
  await cousin.goto(groupUrl)
  await expect(cousin.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/api\/og\/group\/.+\.png/,
  )
  await cousin.getByLabel('Your name for roll-call').fill('Priya')
  await cousin.locator('.target').click()
  await expect(cousin.locator('.leaderboard li')).toHaveCount(2)
  await expect(page.locator('.leaderboard li')).toHaveCount(2)
  await expect(page.locator('.leaderboard')).toContainText('Priya')
  await cousin.close()

  // Navigate to the full illustrated /how-it-works guide from the menu
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.getByRole('button', { name: 'Read the full illustrated guide →' }).click()
  await expect(page).toHaveURL(/\/how-it-works$/)
  await expect(page.getByText("How does tapping a nose prove you're human?")).toBeVisible()
  await page.getByRole('button', { name: 'Go boop something →' }).click()
})

test('registry lookup, public refresh link and shareable certificate editions', async ({
  page,
}) => {
  await scan(page)
  await page.getByText('Claim my Meat Certificate').click()
  const handle = 'record-' + Date.now()
  await page.getByLabel('Public handle').fill(handle)
  await page.getByText('Stamp my certificate').click()
  await page.getByRole('button', { name: 'Deep Thinker' }).click()
  const link = await page.getByLabel('Share link').inputValue()
  expect(link).toContain('?edition=thinker')
  await page.goto(link)
  await expect(page.locator('.certificate.thinker')).toBeVisible()
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /edition=thinker/,
  )
  const refresh = page.getByRole('link', { name: 'Is this you? Boop to refresh →' })
  await expect(refresh).toHaveAttribute('href', new URL('/', link).href)
  await page.getByRole('button', { name: 'Certified Couch Potato' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Save card image (PNG)' }).click()
  expect((await download).suggestedFilename()).toContain('potato.png')
  await page.getByRole('link', { name: 'Look up a certificate' }).click()
  await expect(page.locator('.registry')).toBeVisible()
  await expect(page.locator('.sky')).toHaveCount(0)
  await page.getByLabel('Public handle').fill('@' + handle)
  await page.getByRole('button', { name: 'Look up →' }).click()
  await expect(page.locator('div.certificate')).toContainText(handle)
  await refresh.click()
  await expect(page.locator('.target')).toBeVisible()
})
