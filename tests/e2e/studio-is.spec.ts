import { expect, test } from '@playwright/test'

import { cleanupTestUser, seedTestUser, testUser } from '../helpers/seedUser'

const baseURL = process.env.PLAYWRIGHT_BASE_URL || 'http://localhost:3000'

test.describe('Is tab and artwork page', () => {
  test.beforeAll(async () => {
    await seedTestUser()
  })

  test.afterAll(async () => {
    await cleanupTestUser()
  })

  test('opens an artwork page and the Studio Is tab', async ({ page }) => {
    const artwork = await page.goto(`${baseURL}/hallesches-tor-1894`)
    expect(artwork?.ok()).toBeTruthy()
    await expect(page.getByText(/Hallesches Tor/i).first()).toBeVisible()

    await page.goto(`${baseURL}/studio/login?from=/studio/is`)
    await page.fill('#studio-email', testUser.email)
    await page.fill('#studio-password', testUser.password)
    await page.click('button[type="submit"]')
    await page.waitForURL(/\/studio\/is/)
    await expect(page.getByRole('heading', { name: 'Is' })).toBeVisible()
  })
})
