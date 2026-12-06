import { expect, test } from '@playwright/test'

test('新增 Token Plan、重置冲突筛选并保存编辑修改', async ({ page }) => {
  await page.goto('/#/?kind=server')
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅类型').selectOption('token')
  await expect(page.getByLabel('续费方式')).toBeDisabled()
  await expect(page.getByRole('heading', { name: '额度与重置' })).toHaveCount(0)
  await page.getByLabel('订阅名称').fill('测试 Token Plan')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-12')
  await page.getByLabel('到期时分').fill('15:00')
  await page.getByLabel('每期金额（¥）').fill('0')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page).not.toHaveURL(/kind=server/)
  await expect(page.getByRole('heading', { name: '剩余额度' })).toHaveCount(0)
  await expect(page.getByText('2026 年 12 月 12 日 15:00')).toBeVisible()
  await expect(page.getByText('¥0')).toBeVisible()

  await page.getByRole('link', { name: '编辑订阅' }).click()
  await page.getByLabel('每期金额（¥）').fill('99')
  await page.getByRole('button', { name: '取消' }).click()
  await page.getByRole('link', { name: '编辑订阅' }).click()
  await expect(page.getByLabel('每期金额（¥）')).toHaveValue('0')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-13')
  await page.getByLabel('到期时分').fill('11:00')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByText('2026 年 12 月 13 日 11:00')).toBeVisible()
  await page.getByRole('button', { name: '订阅总览' }).click()
  await expect(page.getByRole('button', { name: '全部' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('listitem').filter({ hasText: '测试 Token Plan' })).toContainText(
    '¥0',
  )
})
