import type { Page } from '@playwright/test'

export async function playRound(page: Page) {
  await page.locator('.target').click()
}
