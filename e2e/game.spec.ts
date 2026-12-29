import { expect, test, type Page } from '@playwright/test'

const cell = (page: Page, name: string) => page.getByRole('button', { name: `Cell ${name}, move here` })

/** A mouse places a wall with one click, a touch screen with two taps. */
async function placeWall(page: Page, name: string, isMobile: boolean) {
  const slot = page.getByRole('button', { name })
  // Aim at the left arm of a horizontal slot: its centre is shared with the crossing slot.
  const box = (await slot.boundingBox())!
  const position = { x: box.width * 0.15, y: box.height / 2 }
  if (isMobile) {
    await slot.tap({ position })
    await expect(page.getByText('Tap the wall again to place it')).toBeVisible()
    await slot.tap({ position })
  } else {
    await slot.click({ position })
  }
}

async function start(page: Page, mode: '2 players' | 'Against the computer', side?: string) {
  await page.goto('/')
  await page.getByRole('radio', { name: mode }).check()
  if (side) await page.getByRole('radio', { name: side }).check()
  // The Runner's moves are predictable.
  if (mode === 'Against the computer') await page.getByRole('radio', { name: /^Runner/ }).check()
  await page.getByRole('button', { name: 'Start' }).click()
}

test('two players take turns moving and placing walls', async ({ page, isMobile }) => {
  await start(page, '2 players')
  await cell(page, 'e2').click()
  await placeWall(page, 'Horizontal wall d2', isMobile)
  await expect(page.getByRole('status')).toHaveText('Player 1 to move')
  await expect(page.getByLabel('Player 2: 9 walls left')).toBeVisible()
  // The wall now stands in front of the e3 square.
  await expect(cell(page, 'e3')).toHaveCount(0)
})

test('the computer answers when you move first', async ({ page }) => {
  await start(page, 'Against the computer', 'Move first')
  await cell(page, 'e2').click()
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await expect(page.getByLabel('Cell e8, Computer')).toBeVisible()
})

test('the computer opens when you move second, with your pawn at the bottom', async ({ page }) => {
  await start(page, 'Against the computer', 'Move second')
  await expect(page.getByRole('status')).toHaveText('Your turn')
  const computer = (await page.getByLabel('Cell e2, Computer').boundingBox())!
  const you = (await page.getByLabel('Cell e9, You').boundingBox())!
  expect(you.y).toBeGreaterThan(computer.y)
})

test('works offline after the first load', async ({ page, context }) => {
  const external: string[] = []
  page.on('request', (request) => {
    if (new URL(request.url()).hostname !== 'localhost') external.push(request.url())
  })

  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  await page.getByRole('radio', { name: '2 players' }).check()
  await page.getByRole('button', { name: 'Start' }).click()
  await cell(page, 'e2').click()
  await expect(page.getByRole('status')).toHaveText('Player 2 to move')
  expect(external).toEqual([])
})

test('the minimax opponent searches in its worker, even offline', async ({ page, context }) => {
  await page.goto('/')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.reload()

  // The default opponent: the Strategist.
  await page.getByRole('button', { name: 'Start' }).click()
  await cell(page, 'e2').click()
  await expect(page.getByRole('status')).toHaveText('Computer is thinking…')
  await expect(page.getByRole('status')).toHaveText('Your turn')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByTestId('evaluation')).toBeVisible()
})
