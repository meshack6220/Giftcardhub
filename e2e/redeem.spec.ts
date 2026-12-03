import { expect, test } from '@playwright/test'

test('redeems a valid gift card into the wallet', async ({ page }) => {
  await page.goto('/redeem')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByRole('link', { name: /create an account/i }).click()
  await page.getByLabel('Full name').fill('Taylor Example')
  await page.getByLabel('Email address').fill('taylor@example.com')
  await page.getByLabel('Password').fill('secure-pass-123')
  await page.getByRole('button', { name: /create account/i }).click()
  await page.getByLabel('6-digit verification code').fill('123456')
  await page.getByRole('button', { name: /verify email/i }).click()
  await expect(page).toHaveURL(/\/account$/)

  await page
    .getByRole('navigation', { name: 'Main navigation' })
    .getByRole('link', { name: 'Redeem' })
    .click()
  await page.getByRole('radio', { name: /steam wallet/i }).check()
  await page.getByLabel('Gift card code').fill('GIFT-2025-ABCD-1234')
  await page.getByRole('button', { name: /validate gift card/i }).click()
  await expect(page.getByText('$50.00')).toBeVisible()
  await expect(page.getByText('••••-••••-••••-1234')).toBeVisible()
  await page.getByRole('button', { name: /choose delivery/i }).click()
  await page.getByRole('button', { name: /confirm redemption/i }).click()
  await expect(page.getByRole('heading', { name: /redemption complete/i })).toBeVisible()
  await expect(page.getByText(/new wallet balance/i)).toBeVisible()
})
