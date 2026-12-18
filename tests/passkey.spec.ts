import { expect, test } from '@playwright/test'

test('first boop registers a passkey and repeat boops reuse it', async ({ page }) => {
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
