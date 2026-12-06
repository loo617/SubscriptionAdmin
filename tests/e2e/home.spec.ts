import { expect, test } from '@playwright/test'

test('首页显示到期顺序、金额和周期，筛选只影响列表', async ({ page }) => {
  await page.goto('/')
  const rows = page.getByRole('list', { name: '订阅，按到期日排序' }).getByRole('listitem')
  await expect(rows).toHaveCount(5)
  const names = ['香港 VPS', 'Atlas Token Plan', '新加坡 VPS', 'Nova Token Plan', '备份服务器']
  for (const [index, name] of names.entries()) await expect(rows.nth(index)).toContainText(name)
  const first = rows.first()
  await expect(first.getByText('12 月 2 日 23:59')).toBeVisible()
  await expect(first.getByText('¥360')).toBeVisible()
  await expect(first.getByText('年付').filter({ visible: true })).toBeVisible()

  const summary = page.getByRole('region', { name: '近期续费总览' })
  await expect(summary).toContainText('656')
  await expect(summary).toContainText('2项')
  await expect(summary).toContainText('其中 1 项需手动续费')
  await page.getByRole('button', { name: 'Token Plan', exact: true }).click()
  await expect(page).toHaveURL(/kind=token/)
  await expect(rows).toHaveCount(2)
  await expect(summary).toContainText('656')
  await page.getByRole('link', { name: '新增订阅' }).click()
  await expect(page.getByLabel('订阅类型')).toHaveValue('token')
  await page.getByRole('button', { name: '取消' }).click()
  await expect(page).toHaveURL(/kind=token/)
  await expect(rows).toHaveCount(2)
})
