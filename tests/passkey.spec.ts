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

test('first boop registers a passkey and repeat boops reuse it', async ({ page }) => {
  const { session, authenticatorId } = await enableVirtualPasskey(page)
  await page.goto('/')
  const stats = await page.evaluate(async () =>
    fetch('/api/stats').then((r) => r.json() as Promise<{ demo: boolean }>),
  )
  test.skip(stats.demo, 'Set PASSKEYS=true in .dev.vars to test WebAuthn')
  for (let i = 0; i < 2; i++) {
    await page.locator('.target').click()
    await expect(page.locator('.reflex')).toBeVisible()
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

  await page.locator('.target').click()
  await expect(page.locator('.reflex')).toBeVisible()
  await page.getByText('Claim my Meat Certificate').click()
  const handle = 'sync-' + Date.now()
  const field = page.getByLabel('Public handle')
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
  await page.evaluate(() => localStorage.removeItem('passkey'))
  await page.goto('/')
  await page.getByRole('button', { name: 'How it works' }).click()
  await page.getByRole('button', { name: 'Use synced passkey' }).click()

  await expect(page.locator('div.certificate')).toContainText(handle)
  await expect(page.locator('div.certificate')).toContainText('2 boops')
  await page.locator('summary').click()
  await expect(page.getByLabel('Bluesky DID')).toHaveValue(did)

  const { credentials } = await session.send('WebAuthn.getCredentials', { authenticatorId })
  expect(credentials).toHaveLength(1)
})
