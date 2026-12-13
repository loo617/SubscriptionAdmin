import { expect, test } from '@playwright/test'

test('保存后刷新可读到最新记录，支持编辑和清空预计扣款日期', async ({ page }) => {
  await page.goto('/#/subscriptions/atlas?kind=token')
  await expect(page.getByText('预计扣款', { exact: true })).toBeVisible()
  await page.getByRole('link', { name: '编辑订阅' }).click()
  await expect(page.getByLabel('预计扣款日期')).toHaveValue('2026-12-04')
  await page.getByLabel('订阅名称').fill('Atlas 已更新')
  await page.getByLabel('每期金额（¥）').fill('0')
  await page.getByLabel('预计扣款日期').fill('2026-12-05')
  await page.getByLabel('订阅名称').press('Enter')
  await expect(page.getByRole('heading', { name: 'Atlas 已更新' })).toBeVisible()
  await expect(page.getByText('2026 年 12 月 5 日')).toBeVisible()
  await page.reload()
  const before = page.viewportSize()!
  await page.setViewportSize({ width: before.width < 630 ? 1280 : 400, height: 560 })
  await expect(page.getByRole('heading', { name: 'Atlas 已更新' })).toBeVisible()
  await expect(page.getByText('¥0')).toBeVisible()
  await page.getByRole('link', { name: '编辑订阅' }).click()
  await expect(page.getByLabel('订阅名称')).toHaveValue('Atlas 已更新')
  await expect(page.getByLabel('每期金额（¥）')).toHaveValue('0')
  await expect(page.getByLabel('预计扣款日期')).toHaveValue('2026-12-05')
  await page.getByRole('button', { name: '清空' }).click()
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByText('预计扣款', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '订阅总览' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'Atlas 已更新' })).toContainText(
    '12 月 4 日',
  )
})

test('写入失败时保留草稿，重试成功后只新增一条记录', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem
    Storage.prototype.setItem = function (key, value) {
      if (key === 'renewbook:subscriptions:v1:demo') {
        Storage.prototype.setItem = original
        throw new Error('Simulated write failure')
      }
      original.call(this, key, value)
    }
  })
  await page.goto('/')
  await page.getByRole('link', { name: '新增订阅' }).click()
  const name = page.getByLabel('订阅名称')
  await name.fill('可重试记录')
  await page.getByLabel('每期金额（¥）').fill('0')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-05')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('alert')).toContainText('保存失败')
  await expect(name).toHaveValue('可重试记录')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('heading', { name: '可重试记录' })).toBeVisible()
  await page.getByRole('button', { name: '订阅总览' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: '可重试记录' })).toHaveCount(1)
})
