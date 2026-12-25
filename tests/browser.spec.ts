import { expect, test } from '@playwright/test'
test('flagship predicts, runs real ML, generates and replays, transfers, and resets', async ({
  page,
}) => {
  const faults: string[] = []
  const external: string[] = []
  page.on('pageerror', (error) => faults.push(error.message))
  page.on('request', (request) => {
    if (!request.url().startsWith('http://127.0.0.1:4173'))
      external.push(request.url())
  })
  await page.goto('/')
  await expect(
    page.getByRole('heading', {
      name: 'Your code passed. Did you understand why?',
    }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Edit input', exact: true }).click()
  await page
    .getByLabel('Supported input JSON')
    .fill('{"kind":"binary","values":[1,2,4,9,12],"target":9}')
  await page.getByRole('button', { name: 'Apply input' }).click()
  await expect(page.locator('.array-caption strong')).toHaveText('9')
  await page.getByRole('button', { name: 'Load guided example' }).click()
  await page.getByRole('button', { name: 'Run prediction' }).click()
  await expect(
    page.getByText('First divergence', { exact: true }),
  ).toBeVisible()
  await expect(page.getByText('supported by local ML')).toBeVisible()
  await page.getByRole('button', { name: 'Generate counterexample' }).click()
  await expect(
    page.getByText('Repeated state detected', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Next comparison checkpoint' }).click()
  await expect(page.getByText('probe 1 · 2/4')).toBeVisible()
  await page
    .getByRole('button', { name: 'Ask a distinguishing question' })
    .click()
  await expect(
    page.getByRole('heading', { name: 'Adaptive question' }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Arena', exact: true }).click()
  await page.getByRole('button', { name: 'Try a transfer check' }).click()
  await expect(
    page.getByRole('heading', { name: 'Transfer check' }),
  ).toBeVisible()
  // Solve the generated binary question from the visible reference state.
  const left = Number(await page.locator('.state-grid dd').nth(0).textContent())
  const mid = Number(await page.locator('.state-grid dd').nth(1).textContent())
  const right = Number(
    await page.locator('.state-grid dd').nth(2).textContent(),
  )
  const target = Number(
    await page.locator('.array-caption strong').textContent(),
  )
  const middleValue = Number(
    await page.locator('.cell.active strong').textContent(),
  )
  const field = await page.locator('label[for=answer]').textContent()
  const expected = field?.includes('left')
    ? middleValue < target
      ? mid + 1
      : left
    : field?.includes('right')
      ? middleValue > target
        ? mid - 1
        : right
      : mid
  await page.locator('#answer').fill(String(expected))
  await page.getByRole('button', { name: 'Run prediction' }).click()
  await expect(page.getByText('Prediction matched')).toBeVisible()
  await page.getByRole('button', { name: 'Next prediction' }).click()
  await expect(
    page.getByRole('heading', { name: 'Prediction', exact: true }),
  ).toBeVisible()
  await expect(page.getByLabel('Your reasoning')).toHaveValue('')
  await page.getByRole('button', { name: 'Learning map' }).click()
  await expect(page.getByText('Boundary reasoning · transfer')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Learning map' }).click()
  await expect(page.getByText('Boundary reasoning · transfer')).toBeVisible()
  await page.getByRole('button', { name: 'Reset progress' }).click()
  await page.getByRole('button', { name: 'Delete progress' }).click()
  await expect(page.getByText('No predictions recorded yet.')).toBeVisible()
  expect(faults).toEqual([])
  expect(external).toEqual([])
})
for (const scenario of [
  { name: 'Breadth-first search', hypothesis: 'Stack used in place of queue' },
  { name: 'Sliding window', hypothesis: 'Outgoing element left in the sum' },
]) {
  test(scenario.name + ' guided diagnosis and witness', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: scenario.name }).click()
    await page.getByRole('button', { name: 'Load guided example' }).click()
    await page.getByRole('button', { name: 'Run prediction' }).click()
    await expect(
      page.getByRole('button', { name: new RegExp(scenario.hypothesis) }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Generate counterexample' }).click()
    await expect(
      page.getByRole('heading', { name: 'Misconception', exact: true }),
    ).toBeVisible()
    await expect(page.locator('.arena-meta')).toContainText('candidates')
  })
}
test('mobile layout stays in viewport and dialog works via keyboard', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390)
  await page.getByRole('button', { name: 'Edit input', exact: true }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})
