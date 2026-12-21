import { playRound } from './round'
import { expect, test, type Page } from '@playwright/test'

async function enableVirtualPasskey(page: Page) {
  const session = await page.context().newCDPSession(page)
  await session.send('WebAuthn.enable')
  const { authenticatorId } = await session.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  return { session, authenticatorId }
}

test.use({ hasTouch: true })

test('one tap registers a passkey and the next round reuses it', async ({ page }) => {
  const { session, authenticatorId } = await enableVirtualPasskey(page)
  await page.goto('/')
  const stats = await page.evaluate(async () =>
    fetch('/api/stats').then((r) => r.json() as Promise<{ demo: boolean }>),
  )
  test.skip(stats.demo, 'Set PASSKEYS=true in .dev.vars to test WebAuthn')
  for (let i = 0; i < 2; i++) {
    await page.locator('.target').tap()
    await expect(page.getByText('Confirmed Meatbag')).toBeVisible()
    await page.getByText('Boop again').click()
  }
  const { credentials } = await session.send('WebAuthn.getCredentials', { authenticatorId })
  expect(credentials).toHaveLength(1)
  expect(credentials[0].signCount).toBeGreaterThan(0)
})

test('synced passkey recovery restores certificate across cleared storage without minting duplicates', async ({
  page,
}) => {
  const { session, authenticatorId } = await enableVirtualPasskey(page)
  await page.goto('/')
  const stats = await page.evaluate(async () =>
    fetch('/api/stats').then((r) => r.json() as Promise<{ demo: boolean }>),
  )
  test.skip(stats.demo, 'Set PASSKEYS=true in .dev.vars to test WebAuthn')

  await playRound(page)
  await expect(page.locator('.reflex')).toBeVisible()
  await page.getByText('Claim my Meat Certificate').click()
  const handle = 'sync-' + Date.now()
  const field = page.getByLabel('Public name')
  await field.fill(handle)
  await field.press('Enter')
  await expect(page.locator('.fresh')).toHaveText('Prime Cut')
  await expect(page.locator('div.certificate')).toContainText('1 boop')

  await page.locator('summary').click()
  const did = 'did:plc:' + 'c'.repeat(24)
  await page.getByLabel('Bluesky DID').fill(did)
  await page.getByText('Save DID').click()
  await expect(page.getByText('Save DID')).toBeDisabled()

  // Simulate opening on a fresh browser/device where localStorage has no passkey hint
  await page.evaluate(() => localStorage.clear())
  await page.goto('/')
  await page.getByRole('button', { name: 'Use an existing passkey' }).click()
  await page.getByText('View my Meat Certificate').click()

  await expect(page.locator('div.certificate')).toContainText(handle)
  await expect(page.locator('div.certificate')).toContainText('2 boops')
  await page.locator('summary').click()
  await expect(page.getByLabel('Bluesky DID')).toHaveValue(did)

  const { credentials } = await session.send('WebAuthn.getCredentials', { authenticatorId })
  expect(credentials).toHaveLength(1)
})

test('only time between the tap and device confirmation counts, including on retry', async ({
  page,
}) => {
  await enableVirtualPasskey(page)
  await page.goto('/')
  test.skip((await (await page.request.get('/api/stats')).json()).demo, 'Requires PASSKEYS=true')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.evaluate(() => {
    let clock = 600000
    performance.now = () => clock
    const create = navigator.credentials.create.bind(navigator.credentials)
    let first = true
    navigator.credentials.create = async (options) => {
      if (first) {
        first = false
        clock += 9000
        throw new DOMException('Canceled', 'NotAllowedError')
      }
      const credential = await create(options)
      clock += 2456
      return credential
    }
    const fetch = window.fetch.bind(window)
    window.fetch = (...args) => {
      if (args[0] === '/api/boop') clock += 8000
      return fetch(...args)
    }
  })
  let posts = 0
  page.on('request', (req) => {
    if (req.url().endsWith('/api/boop')) posts++
  })
  await playRound(page)
  await expect(page.getByRole('alert')).toContainText('canceled')
  expect(posts).toBe(0)
  expect(await page.evaluate(() => localStorage.getItem('passkeyBest'))).toBeNull()
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.locator('.reflex')).toContainText('2.456 s')
  expect(await page.evaluate(() => localStorage.getItem('passkeyBest'))).toBe('2456')
  expect(posts).toBe(1)
})
