import { expect, test } from '@playwright/test'

test('配置到期提醒、发送通知、不重复发送并支持点击跳转详情', async ({ page }) => {
  await page.addInitScript(() => {
    const sent: Array<{ title: string; body: string }> = []
    const instances: Array<{ onclick: (() => void) | null }> = []

    class MockNotification {
      static get permission() {
        return sessionStorage.getItem('__mockNotifPerm') || 'default'
      }
      static async requestPermission() {
        sessionStorage.setItem('__mockNotifPerm', 'granted')
        return 'granted'
      }
      onclick: (() => void) | null = null
      constructor(title: string, options?: { body?: string }) {
        sent.push({ title, body: options?.body ?? '' })
        instances.push(this)
      }
    }

    Object.defineProperty(window, 'Notification', {
      configurable: true,
      writable: true,
      value: MockNotification,
    })
    ;(window as unknown as Record<string, unknown>).__mockNotifications = sent
    ;(window as unknown as Record<string, unknown>).__triggerLastNotificationClick = () => {
      instances.at(-1)?.onclick?.()
    }
  })

  await page.goto('/#/subscriptions/hong-kong')
  await page.getByRole('link', { name: '编辑订阅' }).click()
  await page.getByLabel('续费方式').selectOption('off')
  await page.getByRole('button', { name: '保存订阅' }).click()

  await page.getByRole('link', { name: '提醒设置' }).click()
  await expect(page.getByRole('heading', { name: '提醒设置' })).toBeVisible()
  await page.getByRole('button', { name: '授权系统通知' }).click()
  await expect(page.getByText('已授权')).toBeVisible()

  await page.getByRole('button', { name: '发送测试通知' }).click()
  await expect(page.getByText('测试通知已发送。')).toBeVisible()

  await page.getByLabel(/开启系统到期提醒/).check()
  await page.getByLabel('每日提醒时间').fill('09:00')
  await page.getByRole('button', { name: '保存设置' }).click()
  await expect(page.getByRole('status')).toHaveText('提醒设置已保存')

  // Demo clock is 2026-11-28T12:00:00+08:00; adding a subscription due in 3 days with renew='off' triggers immediately.
  await page.getByRole('button', { name: '订阅总览' }).click()
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅名称').fill('提醒测试订阅')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-01')
  await page.getByLabel('每期金额（¥）').fill('50')
  await page.getByLabel('续费方式').selectOption('off')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('heading', { name: '提醒测试订阅' })).toBeVisible()

  const sentAfterCreate = await page.evaluate(
    () =>
      (window as unknown as { __mockNotifications: Array<{ title: string; body: string }> })
        .__mockNotifications,
  )
  expect(sentAfterCreate.some((n) => n.title.includes('提醒测试订阅 3 天后到期'))).toBe(true)
  expect(
    sentAfterCreate.some((n) => n.body.includes('已设到期不续费，请确认是否备份数据/停服')),
  ).toBe(true)

  // Reloading keeps permission granted via sessionStorage; deduplication prevents resending on the same node.
  await page.reload()
  await expect(page.getByRole('heading', { name: '提醒测试订阅' })).toBeVisible()
  const sentAfterReload = await page.evaluate(
    () =>
      (window as unknown as { __mockNotifications: Array<{ title: string; body: string }> })
        .__mockNotifications,
  )
  expect(sentAfterReload).toHaveLength(0)

  // A muted subscription due in 3 days does not trigger a notification.
  await page.getByRole('button', { name: '订阅总览' }).click()
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅名称').fill('静音提醒订阅')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-01')
  await page.getByLabel('每期金额（¥）').fill('50')
  await page.getByLabel(/静音到期提醒/).check()
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('heading', { name: '静音提醒订阅' })).toBeVisible()
  const sentAfterMuted = await page.evaluate(
    () =>
      (window as unknown as { __mockNotifications: Array<{ title: string; body: string }> })
        .__mockNotifications,
  )
  expect(sentAfterMuted).toHaveLength(0)

  // An archived subscription does not trigger a notification.
  await page.getByRole('button', { name: '订阅总览' }).click()
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅名称').fill('归档不提醒订阅')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-05')
  await page.getByLabel('每期金额（¥）').fill('50')
  await page.getByLabel(/静音到期提醒/).check()
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('heading', { name: '归档不提醒订阅' })).toBeVisible()
  await page.getByRole('button', { name: '归档（已退订）' }).click()
  await expect(page.getByText('已归档（已退订）')).toBeVisible()
  await page.reload()
  const sentAfterArchive = await page.evaluate(
    () =>
      (window as unknown as { __mockNotifications: Array<{ title: string; body: string }> })
        .__mockNotifications,
  )
  expect(sentAfterArchive).toHaveLength(0)

  // Test notification click deep-linking to detail view (due in 7 days triggers immediately).
  await page.getByRole('button', { name: '订阅总览' }).click()
  await page.getByRole('button', { name: /在用/ }).click()
  await page.getByRole('link', { name: '新增订阅' }).click()
  await page.getByLabel('订阅名称').fill('点击跳转订阅')
  await page.getByLabel('到期日期', { exact: true }).fill('2026-12-05')
  await page.getByLabel('每期金额（¥）').fill('50')
  await page.getByRole('button', { name: '保存订阅' }).click()
  await expect(page.getByRole('heading', { name: '点击跳转订阅' })).toBeVisible()
  const targetUrl = page.url()
  await page.getByRole('button', { name: '订阅总览' }).click()

  await page.evaluate(() => {
    ;(
      window as unknown as { __triggerLastNotificationClick: () => void }
    ).__triggerLastNotificationClick()
  })
  await expect(page).toHaveURL(targetUrl)
  await expect(page.getByRole('heading', { name: '点击跳转订阅' })).toBeVisible()
})
