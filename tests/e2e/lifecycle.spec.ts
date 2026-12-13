import { expect, test } from '@playwright/test'

test('确认已续费（含月末顺延）、写入续费记录并更新首页排序和摘要', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅类型').selectOption('token')
  await page.getByLabel('订阅名称').fill('月末对齐测试')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-01-31')
  await page.getByLabel('到期时分').fill('12:00')
  await page.getByLabel('订阅周期').selectOption('monthly')
  await page.getByLabel('每期金额（¥）').fill('88')
  await page.getByRole('button', { name: '保存订阅' }).click()

  await page.getByRole('button', { name: '确认已续费' }).click()
  const dialog = page.getByRole('dialog', { name: '确认已续费' })
  await expect(dialog.getByLabel('下期到期日期', { exact: true })).toHaveValue('2026-02-28')
  await expect(dialog.getByLabel('下期到期时分')).toHaveValue('12:00')
  await expect(dialog.getByLabel('本次实付金额（¥）')).toHaveValue('88')
  await dialog.getByLabel('本次实付金额（¥）').fill('79')
  await dialog.getByLabel('续费备注').fill('活动优惠续费')
  await dialog.getByRole('button', { name: '确认续费' }).click()

  await expect(page.getByText('2026 年 2 月 28 日 12:00', { exact: true })).toBeVisible()
  const history = page.getByRole('region', { name: '续费记录' })
  await expect(history).toContainText('¥79')
  await expect(history).toContainText('活动优惠续费')

  await page.reload()
  await expect(page.getByRole('region', { name: '续费记录' })).toContainText('活动优惠续费')

  await page.getByRole('button', { name: '订阅总览' }).click()
  await page.getByRole('listitem').filter({ hasText: '香港 VPS' }).getByRole('link').click()
  await page.getByRole('button', { name: '确认已续费' }).click()
  const serverDialog = page.getByRole('dialog', { name: '确认已续费' })
  await expect(serverDialog.getByLabel('下期到期日期', { exact: true })).toHaveValue('2027-12-02')
  await serverDialog.getByRole('button', { name: '确认续费' }).click()
  await expect(page.getByText('2027 年 12 月 2 日 23:59', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: '订阅总览' }).click()
  await expect(page.getByRole('region', { name: '近期续费总览' })).toContainText('296')
  const rows = page.getByRole('list', { name: '订阅，按到期日排序' }).getByRole('listitem')
  await expect(rows.first()).toContainText('月末对齐测试')
  await expect(rows.nth(1)).toContainText('Atlas Token Plan')
})

test('归档与恢复在用状态，二次确认永久删除订阅', async ({ page }) => {
  await page.goto('/#/subscriptions/hong-kong')
  await page.getByRole('button', { name: '归档（已退订）' }).click()
  await expect(page.getByText('已归档（已退订）')).toBeVisible()

  await page.getByRole('button', { name: '订阅总览' }).click()
  await expect(page).toHaveURL(/status=archived/)
  await expect(page.getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('listitem').first()).toContainText('香港 VPS')
  await page.getByRole('button', { name: /在用/ }).click()
  await expect(page.getByRole('region', { name: '近期续费总览' })).toContainText('296')
  await page.getByRole('button', { name: /已归档/ }).click()

  await page.reload()
  await expect(page.getByRole('listitem').first()).toContainText('香港 VPS')
  await page.getByRole('listitem').first().getByRole('link').click()
  await page.getByRole('button', { name: '恢复为在用' }).click()
  await expect(page.getByText('待手动续费')).toBeVisible()

  await page.getByRole('button', { name: '删除订阅' }).click()
  const confirmDialog = page.getByRole('alertdialog', { name: '永久删除订阅' })
  await expect(confirmDialog).toContainText('香港 VPS')
  await confirmDialog.getByRole('button', { name: '取消' }).click()
  await expect(page.getByRole('heading', { name: '香港 VPS' })).toBeVisible()

  await page.getByRole('button', { name: '删除订阅' }).click()
  await page.getByRole('button', { name: '确认永久删除' }).click()
  await expect(page.getByRole('heading', { name: '订阅总览' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: '香港 VPS' })).toHaveCount(0)

  await page.reload()
  await expect(page.getByRole('listitem').filter({ hasText: '香港 VPS' })).toHaveCount(0)
})
