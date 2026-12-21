import { playRound } from './round'
import { test, expect, type Page } from '@playwright/test'

async function scan(page: Page) {
  await page.goto('/')
  await playRound(page)
  await expect(page.locator('.victory')).toBeVisible()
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
    await playRound(page)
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
  const field = page.getByLabel('Public name')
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
  await page.getByLabel('Profile link').fill(profileUrl)
  await page.getByText('Save profile').click()
  await expect(page.getByText('Save profile')).toBeDisabled()
  await expect(page.locator('.boundProfile')).toHaveAttribute('rel', 'me noopener noreferrer')
  await expect(page.locator('.statusPills')).toContainText('Bluesky')
  await expect(page.locator('.statusPills')).toContainText('Profile')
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
    await page.getByText('Challenge a friend').click()
    await page.getByLabel('First name').fill('Naval')
    await page.getByText('Create & copy link').click()
    const url = await page.getByLabel('Share link').inputValue()
    await page.getByText('Ping an AI chatbot with this link').click()
    await expect(page.getByLabel('Chatbot message')).toHaveValue(new RegExp(url))
    await page.keyboard.press('Escape')
    const reopened = await page.context().newPage()
    await reopened.goto(url)
    await expect(reopened.getByText('Your link is ready!')).toBeVisible()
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
      await playRound(friend)
      await expect(friend.getByText('Mutual Boop!')).toBeVisible()
      await expect(page.getByText('Mutual Boop!')).toBeVisible()
      await expect(friend.locator('.players')).toContainText('Naval')
      await expect(page.locator('.players')).toContainText('You')
      await expect(page.locator('.verdict')).toBeVisible()
      const spectator = await browser.newPage()
      await scan(spectator)
      await spectator.getByText('Challenge a friend').click()
      await expect(spectator.getByLabel('First name')).toBeVisible()
      await spectator.goto(url)
      await expect(spectator.locator('.players')).toContainText('Challenger')
      await expect(spectator.locator('.players')).not.toContainText('You')
      await spectator.close()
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
  await playRound(page)
  await expect(page.locator('.victory')).toBeVisible()

  // Launch a Group Chat Roll-Call and watch a friend join live over SSE
  await page.getByRole('button', { name: 'Start a group race' }).click()
  await page.getByLabel('Your name (optional)').fill('Naval')
  await page.getByLabel('Race name').fill('Christmas Couch Crew')
  await page.getByRole('button', { name: 'Create group race' }).click()
  await expect(page.locator('.leaderboard li')).toHaveCount(1)
  const groupUrl = await page.getByLabel('Share link').inputValue()

  const cousin = await browser.newPage()
  await cousin.goto(groupUrl)
  await expect(cousin.locator('meta[property="og:image"]')).toHaveAttribute(
    'content',
    /\/api\/og\/group\/.+\.png/,
  )
  await cousin.getByLabel('Your name for the race').fill('Priya')
  await playRound(cousin)
  await expect(cousin.locator('.leaderboard li')).toHaveCount(2)
  await expect(page.locator('.leaderboard li')).toHaveCount(2)
  await expect(page.locator('.leaderboard')).toContainText('Priya')
  await expect(cousin.locator('.myRank')).toContainText('of 2')
  await expect(cousin.locator('.leaderboard')).toContainText('Priya (you)')
  await cousin.close()

  // Navigate to the full illustrated /how-it-works guide from the menu
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.getByRole('button', { name: 'Read the guide →' }).click()
  await expect(page).toHaveURL(/\/how-it-works$/)
  await expect(page.getByText('What does the game check?')).toBeVisible()
  await page.getByRole('button', { name: 'Back to the game →' }).click()
})

test('registry lookup, public refresh link and shareable certificate editions', async ({
  page,
}) => {
  await scan(page)
  await page.getByText('Claim my Meat Certificate').click()
  const handle = 'record-' + Date.now()
  await page.getByLabel('Public name').fill(handle)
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
  await page.getByLabel('Public name').fill('@' + handle)
  await page.getByRole('button', { name: 'Look up →' }).click()
  await expect(page.locator('div.certificate')).toContainText(handle)
  await refresh.click()
  await expect(page.locator('.target')).toBeVisible()
})

test('personalize, seal, save and reopen a greeting card after a live reply', async ({
  page,
  browser,
}) => {
  await scan(page)
  await page.getByText('Send a greeting card').click()
  await page.getByLabel('To', { exact: true }).fill('Priya')
  await page.getByLabel('From', { exact: true }).fill('Naval')
  const note = 'Remember that road trip? Let’s go again! ♥'
  await page.getByLabel('Your message').fill(note)
  for (const design of ['Hello', 'Love', 'Holiday', 'Birthday']) {
    await page.getByRole('button', { name: design, exact: true }).click()
    await expect(page.locator('.keepsake')).toHaveAccessibleName(/Remember that road trip/)
  }
  await page.getByText('Seal & copy link').click()
  const url = await page.getByLabel('Share link').inputValue()
  const friend = await browser.newPage({
    viewport: { width: 320, height: 650 },
    reducedMotion: 'reduce',
  })
  await friend.goto(url)
  await expect(friend.locator('.airmail')).toContainText('For Priya')
  await expect(friend.locator('.keepsake')).toHaveCount(0)
  await expect(friend.locator('meta[property="og:title"]')).toHaveAttribute(
    'content',
    'Naval sent you a card!',
  )
  await expect(friend.locator('meta[property="og:description"]')).not.toHaveAttribute(
    'content',
    /road trip/,
  )
  await friend.getByText('Open your card').click()
  const print = friend.locator('.keepsake')
  await expect(print).toHaveAttribute('data-ready', 'true')
  await expect(print).toHaveAccessibleName('Happy birthday! — For Priya. ' + note + ' — Naval')
  const download = friend.waitForEvent('download')
  await friend.getByRole('button', { name: 'Save card image (PNG)' }).click()
  const image = await (await download).path()
  const { readFile } = await import('node:fs/promises')
  const png = await readFile(image)
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1600, 2000])
  await friend.getByText('Boop back →').click()
  await playRound(friend)
  await expect(page.getByText('Mutual Boop!')).toBeVisible()
  await page.getByText('Reopen card').click()
  await expect(page.locator('.keepsake')).toHaveAccessibleName(/For Priya/)
  await friend.reload()
  await friend.getByText('Reopen card').click()
  await expect(print).toHaveAccessibleName(/Remember that road trip/)
  await friend.close()
})

test('all three chatbot messages include the same working challenge for the current boop', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const requests: string[] = []
  page.on('request', (r) => {
    if (r.method() === 'POST' || !r.url().startsWith('http://localhost:'))
      requests.push(new URL(r.url()).pathname)
  })
  await page.setViewportSize({ width: 320, height: 568 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByText(/Race a friend or ping an AI chatbot/)).toBeInViewport()
  await playRound(page)
  await expect(page.getByText('Boop again')).toBeInViewport({ ratio: 1 })
  await page.getByText('Ping an AI chatbot', { exact: true }).click()
  const prompt = page.getByLabel('Chatbot message')
  await expect(prompt).toHaveValue(/cat's nose in 1\.5 seconds[\s\S]*excuse/)
  const url = (await prompt.inputValue()).split('\n')[1]
  expect(url).toMatch(/^http:\/\/localhost:\d+\/b\/[a-z0-9]+$/)
  const challenge = await page.request.get(url.replace('/b/', '/api/duel/'))
  expect(await challenge.json()).toMatchObject({
    name: 'Someone',
    sender: { style: 'cat', ms: 1500 },
  })
  await page.getByText('Poem', { exact: true }).click()
  await expect(prompt).toHaveValue(/poem/)
  await page.getByText('Copy message').click()
  await expect(page.getByText('Copied! Paste into chat')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toEqual(
    await prompt.inputValue(),
  )
  expect(await prompt.inputValue()).toContain(url)
  await page.getByText('Roast', { exact: true }).click()
  await expect(prompt).toHaveValue(/Roast/)
  expect(await prompt.inputValue()).toContain(url)
  await page.keyboard.press('Escape')
  await page.locator('.ping').click()
  await expect(prompt).toHaveValue(new RegExp(url))
  await page.keyboard.press('Escape')
  await page.getByText('Boop again').click()
  await page.getByText('Brass Bell', { exact: true }).click()
  await playRound(page)
  await expect(page.locator('.eyebrow')).toContainText('2/')
  await expect(page.locator('.tier')).toContainText(/best/i)
  await page.locator('.ping').click()
  await expect(prompt).toHaveValue(/brass bell/)
  expect(await prompt.inputValue()).not.toContain(url)
  await page.reload()
  await expect(page.locator('.earned')).toHaveCount(2)
  expect(requests).toEqual(['/api/boop', '/api/duel', '/api/boop', '/api/duel'])
})

test('a failed chatbot link can be retried without copying an incomplete message', async ({
  page,
}) => {
  await scan(page)
  await page.route(
    '**/api/duel',
    (route) => route.fulfill({ status: 503, json: { error: 'Couldn’t create link.' } }),
    { times: 1 },
  )
  await page.locator('.ping').click()
  await expect(page.getByRole('alert')).toContainText('Couldn’t create link.')
  await expect(page.getByText('Copy message')).toHaveCount(0)
  await page.getByText('Try again').click()
  await expect(page.getByLabel('Chatbot message')).toHaveValue(/\/b\/[a-z0-9]+/)
})

test('an AI ping keeps personal invitations private and can receive a bot note', async ({
  page,
  browser,
}) => {
  await scan(page)
  await page.getByText('Challenge a friend').click()
  await page.getByLabel('First name').fill('Naval')
  await page.getByLabel('Challenge (optional)').fill('Personal greeting')
  await page.getByText('Create & copy link').click()
  const personal = await page.getByLabel('Share link').inputValue()
  await page.getByText('← Back to results').click()
  await page.locator('.ping').click()
  const field = page.getByLabel('Chatbot message')
  await expect(field).toHaveValue(/\/b\/[a-z0-9]+/)
  const url = (await field.inputValue()).split('\n')[1]
  expect(url).not.toBe(personal)
  await page.keyboard.press('Escape')
  await page.getByText('View my sent link').click()
  await expect(page.getByLabel('Share link')).toHaveValue(personal)
  const bot = await browser.newPage()
  await bot.goto(url)
  await expect(bot.locator('.invitation')).toContainText('Someone')
  await expect(bot.locator('.invitation')).not.toContainText('Personal greeting')
  await bot.getByText("I'm a bot, honestly").click()
  await bot.locator('textarea').fill('No fingers!')
  await bot.getByText('Send bot note').click()
  await expect(bot.locator('.note')).toHaveText('No fingers!')
  await bot.close()
  await page.goto(url)
  await expect(page.locator('.note')).toHaveText('No fingers!')
})

test('failed check can retry or dismiss without recording a score', async ({ page }) => {
  let attempts = 0
  await page.route('**/api/stats', (route) =>
    route.fulfill({ json: { count: 10, demo: false, siteKey: 'test' } }),
  )
  await page.route('https://challenges.cloudflare.com/**', (route) => {
    attempts++
    return route.abort()
  })
  await page.goto('/')
  await playRound(page)
  await expect(page.getByRole('alert')).toContainText('Couldn’t load')
  await page.getByText('Try again', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Couldn’t load')
  expect(attempts).toBe(2)
  await page.getByText('Back to game').click()
  await expect(page.locator('.target')).toBeEnabled()
  await expect(page.locator('.earned')).toHaveCount(0)
  expect(await page.evaluate(() => localStorage.getItem('passkeyBest'))).toBeNull()
})

test('guide navigation preserves an unsent card and browser Back restores play', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.getByText('Read the guide →').click()
  await page.goBack()
  await expect(page.locator('.target')).toBeVisible()
  await playRound(page)
  await page.getByText('Send a greeting card').click()
  await page.getByLabel('To', { exact: true }).fill('Stella')
  await page.getByText('How to play →').click()
  await page.getByText('← Back to the game').click()
  await expect(page.getByLabel('To', { exact: true })).toHaveValue('Stella')
})

test('the first tap submits once and waits for the server before awarding a score', async ({
  page,
}) => {
  let resume!: () => void
  const pending = new Promise<void>((resolve) => {
    resume = resolve
  })
  let posts = 0
  await page.route('**/api/boop', async (route) => {
    posts++
    await pending
    await route.continue()
  })
  await page.goto('/')
  await playRound(page)
  await expect(page.locator('.target')).toBeDisabled()
  await page.keyboard.press('Space')
  await expect(page.locator('.victory')).toHaveCount(0)
  resume()
  await expect(page.locator('.victory')).toBeVisible()
  expect(posts).toBe(1)
})

test('challenge preview card, responder name, My Challenges tracker, and expired state', async ({
  page,
  browser,
}) => {
  await scan(page)
  await page.getByText('Challenge a friend').click()
  await page.getByLabel('First name').fill('Naval')
  await page.getByLabel('Who’s it for?').fill('Priya')
  await page.getByRole('button', { name: 'Fastest finger wins.' }).click()
  await page.getByText('Create & copy link').click()

  // Waiting screen showcases the actual challenge (sender, target score, opponent slot, taunt)
  await expect(page.locator('.challengeCard')).toContainText('Naval')
  await expect(page.locator('.challengeCard')).toContainText('1.5 s')
  await expect(page.locator('.challengeCard')).toContainText('Priya')
  await expect(page.locator('.challengeQuote')).toContainText('Fastest finger wins.')
  const url1 = await page.getByLabel('Share link').inputValue()

  // Create a second pending challenge so we have multiple tracked challenges
  await page.getByText('← Back to results').click()
  await page.getByText('Challenge a friend').click()
  await page.getByLabel('Who’s it for?').fill('Sam')
  await page.getByText('Create & copy link').click()
  await expect(page.locator('.challengeCard')).toContainText('Sam')

  // Priya opens challenge #1, sees personalized greeting & pre-filled name, and boops back
  const friend = await browser.newPage()
  await friend.goto(url1)
  await expect(friend.locator('.targetHello')).toContainText('Hey Priya!')
  await expect(friend.locator('.beatPill')).toContainText('Beat 1.5 s')
  await expect(friend.getByLabel('Your name for the challenge')).toHaveValue('Priya')
  await playRound(friend)
  await expect(friend.getByText('Mutual Boop!')).toBeVisible()
  await friend.close()

  // Sender opens My Challenges and sees both the replied duel (with Priya) and the waiting duel (Sam)
  await page.getByRole('button', { name: /My challenges/ }).click()
  await expect(page.getByRole('heading', { name: 'My Challenges' })).toBeVisible()
  await expect(page.locator('.challengeList li')).toHaveCount(2)
  await expect(page.locator('.challengeList')).toContainText('vs Priya')
  await expect(page.locator('.challengeList')).toContainText('vs Sam')

  // Clicking the replied row opens Mutual Boop with Priya's name and targeted rematch pre-fill
  await page.locator('.challengeRow', { hasText: 'vs Priya' }).locator('.challengeMain').click()
  await expect(page.getByText('Mutual Boop!')).toBeVisible()
  await expect(page.locator('.players')).toContainText('Priya')
  await page.getByRole('button', { name: 'Create a rematch link' }).click()
  await expect(page.getByLabel('Who’s it for?')).toHaveValue('Priya')
  await page.getByText('← Back to results').click()

  // Opening a challenge whose SSE reports expiration switches cleanly to Challenge expired
  await page.route('**/api/duel/*/stream', (route) =>
    route.fulfill({
      status: 200,
      headers: { 'Content-Type': 'text/event-stream' },
      body: 'event: expired\ndata: {}\n\n',
    }),
  )
  await page.getByRole('button', { name: /My challenges/ }).click()
  await page.locator('.challengeRow', { hasText: 'vs Sam' }).locator('.challengeMain').click()
  await expect(page.getByRole('heading', { name: 'Challenge expired' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create a new challenge' })).toBeVisible()
  await page.unroute('**/api/duel/*/stream')

  // Create an AI ping + a group race, verify both appear in My Challenges, and cancel a waiting duel
  await page.getByRole('button', { name: 'Boop again' }).click()
  await playRound(page)
  await page.locator('.ping').click()
  await expect(page.getByLabel('Chatbot message')).toHaveValue(/\/b\/[a-z0-9]+/)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Start a group race' }).click()
  await page.getByLabel('Race name').fill('Desk Dash')
  await page.getByRole('button', { name: 'Create group race' }).click()
  await expect(page.locator('.leaderboard li')).toHaveCount(1)
  await page.getByRole('button', { name: /My challenges/ }).click()
  await expect(page.locator('.challengeList')).toContainText('vs AI Chatbot')
  await expect(page.locator('.challengeList')).toContainText('Desk Dash')
  await page.getByRole('button', { name: 'Cancel challenge for AI Chatbot' }).click()
  await expect(page.locator('.challengeList')).not.toContainText('vs AI Chatbot')
})
