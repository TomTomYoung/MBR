import { editions } from '../../src/data/editions.js';
import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('mbr-preferred-edition'))
      localStorage.setItem('mbr-preferred-edition', '4');
  });
});

function atInfirmary() {
  const e = new Investigation(editions[4].data);
  e.state.started = true;
  e.collect('arrival');
  e.travel('infirmary', { jump: true });
  e.discover(e.data.markers.find((m) => m.node === 'infirmary').id);
  return e;
}
async function open(page, e, width = 1366, height = 768) {
  await page.setViewportSize({ width, height });
  await page.addInitScript(
    (save) => localStorage.setItem('mbr-investigation-v4', save),
    e.exportSave(),
  );
  await page.goto('/');
  await expect(page.locator('canvas')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('the four-line field fits the infirmary clue and new locations on desktop', async ({
  page,
}) => {
  await open(page, atInfirmary());
  await page.getByRole('button', { name: /天井蓋の白粉/ }).click();
  const message = page.locator('#message');
  await expect(message).toContainText('輪郭が現れた場所：講堂、天井点検路');
  for (const [width, height] of [
    [1366, 768],
    [1724, 908],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.locator('#paging')).toBeHidden();
    const rows = await message.evaluate(
      (el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight),
    );
    expect(rows).toBeCloseTo(4, 2);
    expect(await message.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(
      1,
    );
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(
      height,
    );
  }
});

test('zoom, mobile message pagination and history stay in the selected edition', async ({
  page,
}) => {
  await open(page, atInfirmary());
  const stored = () => page.evaluate(() => localStorage.getItem('mbr-investigation-v4'));
  const before = await stored();
  await page.locator('#enlarge').click();
  await expect(page.locator('#zoom-art')).toHaveAttribute('src', /infirmary\.png/);
  await page.keyboard.press('Escape');
  await expect(page.locator('#zoom')).toBeHidden();
  expect(await stored()).toBe(before);
  await page.getByRole('button', { name: /天井蓋の白粉/ }).click();
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(page.locator('#page-count')).toHaveText('1 / 2');
  await expect(page.locator('#next-page')).toBeEnabled();
  await page.locator('#next-page').click();
  await expect(page.locator('#next-page')).toBeDisabled();
  expect(await page.locator('#message').evaluate((el) => el.scrollTop > 0)).toBe(true);
  await page.locator('#prev-page').click();
  expect(await page.locator('#message').evaluate((el) => el.scrollTop)).toBe(0);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator('#history').click();
  await expect(page.locator('.history')).toContainText('粉の上に片方だけ');
  await page.locator('#close-book').click();
  await page.locator('#settings-tab').click();
  await page.getByLabel('プレイする版').selectOption('2');
  await page.getByRole('button', { name: /調査を始める/ }).click();
  await page.locator('#history').click();
  await expect(page.locator('.history')).not.toContainText('粉の上に片方だけ');
});

test('full scene replay can rewind or cancel without recording testimony', async ({ page }) => {
  const e = atInfirmary();
  await open(page, e);
  await page.locator('.marker').click();
  await expect(page.locator('#replay-art')).toHaveAttribute('src', /infirmary\.png/);
  await expect(page.locator('#previous-line')).toBeDisabled();
  await page.locator('#next-line').click();
  await expect(page.locator('#replay-context')).toContainText('発言時刻');
  await page.locator('#previous-line').click();
  await expect(page.locator('#replay-context')).toHaveText('客観描写');
  await expect(page.locator('#replay-page')).toHaveText('1 / 4');
  await page.keyboard.press('Escape');
  const state = await page.evaluate(() => JSON.parse(localStorage.getItem('mbr-investigation-v4')));
  expect(state.records).toEqual(e.state.records);
  expect(state.replayed).toEqual([]);
});

test('local and all routes retain distant destinations and hide locked names in search', async ({
  page,
}) => {
  await open(page, atInfirmary());
  await page.locator('#map-tab').click();
  await expect(page.locator('#near-routes')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: '温室・水路縁 未訪問' })).toBeVisible();
  await page.locator('#all-routes').click();
  await expect(page.locator('#all-routes')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#map-search').fill('点検路');
  await expect(page.locator('#commands .command')).toHaveCount(0);
  await page.locator('#map-search').clear();
  await page.locator('#unvisited').check();
  await page.locator('#map-area').selectOption('水辺');
  await expect(page.locator('#commands .command')).toHaveCount(1);
  await page.locator('#near-routes').click();
  await page.locator('#commands .command').click();
  await expect(page.locator('#location-name')).toHaveText('温室・水路縁');
});

test('pinned evidence stays beside fields and becomes a switchable drawer on mobile', async ({
  page,
}) => {
  const e = atInfirmary();
  e.finishReplay(e.state.found[0]);
  e.collect('e07b');
  await open(page, e);
  await page.locator('.report-link').click();
  await page.getByLabel('調査メモ').fill('二つの口');
  await page.locator('.crosslink').click();
  await page.locator('[data-pin=e07b]').click();
  await page.locator('[data-pin=paper]').click();
  await page.getByRole('button', { name: 'リポートに戻る' }).click();
  const cards = page.locator('.report-references .record-card');
  const fields = page.locator('.fields');
  const left = await cards.first().boundingBox();
  expect(left.x + left.width).toBeLessThan((await fields.boundingBox()).x);
  await expect(cards.last()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cards.last()).toBeHidden();
  await page.locator('.flip').click();
  await expect(cards.last()).toBeVisible();
  await expect(cards.first()).toBeHidden();
  const rect = await fields.boundingBox();
  expect(rect.y + rect.height).toBeLessThan(
    (await page.locator('.report-references').boundingBox()).y,
  );
  await page.locator('.drawer-toggle').click();
  await expect(cards.last()).toBeHidden();
  await page.locator('#close-book').click();
  await page.locator('#settings-tab').click();
  await expect(page.getByLabel('調査メモ')).toHaveValue('二つの口');
  await page.locator('#close-book').click();
  await page.locator('.move-toggle').click();
  await page.getByRole('button', { name: '天井点検路', exact: true }).click();
  await expect(page.locator('#location-name')).toHaveText('天井点検路');
});

test('each discovered incident at a shared site opens its own report and draft', async ({
  page,
}) => {
  const e = atInfirmary();
  e.travel('studio', { jump: true });
  const markers = e.data.markers.filter((m) => m.node === 'studio');
  for (const marker of markers) e.discover(marker.id);
  await open(page, e);
  const links = page.locator('.report-link');
  await expect(links).toHaveCount(2);
  await links.nth(1).click();
  await expect(page.locator('.report-card')).toHaveAttribute('data-case', markers[1].caseId);
  await page.locator('[data-field=victim]').selectOption('p04');
  await page.getByLabel('事件を切り替える').selectOption(markers[0].caseId);
  await expect(page.locator('[data-field=victim]')).toHaveValue('');
  await page.locator('#close-book').click();
  await links.nth(1).click();
  await expect(page.locator('[data-field=victim]')).toHaveValue('p04');
});
