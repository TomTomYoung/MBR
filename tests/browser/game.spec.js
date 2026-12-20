import { editions } from '../../src/data/editions.js';
import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';
import { gameData, caseId } from '../../src/data/game.js';
import { solutions } from '../../src/data/solutions.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('mbr-preferred-edition'))
      localStorage.setItem('mbr-preferred-edition', '4');
  });
});
function fullSave() {
  const e = new Investigation(editions[4].data);
  for (let step = 0; step < 20; step++)
    for (const id of [...e.state.unlocked]) {
      e.travel(id, { jump: true });
      for (const m of gameData.markers.filter((m) => m.node === id)) {
        e.discover(m.id);
        e.finishReplay(m.caseId);
      }
      for (const r of e.availableEvidence()) e.collect(r.id);
    }
  e.state.started = true;
  return e;
}
test('new game: discovery, interrupted replay, testimony, unlock, save and map jump', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.getByRole('button', { name: '島へ届いた調査資料', exact: false }).click();
  await page.getByRole('button', { name: '地図', exact: true }).click();
  await page.getByRole('button', { name: '保健室 未訪問' }).click();
  await expect(page.locator('#location-name')).toHaveText('保健室');
  await page.getByRole('button', { name: '人型を調べる：寝台の下の人型' }).click();
  await page.getByRole('button', { name: '再現する：寝台の下の人型' }).click();
  await page.getByRole('button', { name: '再現を中断する' }).click();
  expect(
    JSON.parse(await page.evaluate(() => localStorage.getItem('mbr-investigation-v4'))).replayed,
  ).toHaveLength(0);
  await page.getByRole('button', { name: '再現する：寝台の下の人型' }).click();
  for (let i = 0; i < 4; i++) await page.locator('#next-line').click();
  await page.getByRole('button', { name: '天井蓋の白粉', exact: false }).click();
  await page.getByRole('button', { name: '地図', exact: true }).click();
  await page.getByRole('button', { name: '天井点検路 未訪問' }).click();
  await expect(page.locator('#location-name')).toHaveText('天井点検路');
  await page.getByRole('button', { name: '点検路の持出し痕', exact: false }).click();
  await page.reload();
  await expect(page.locator('#location-name')).toHaveText('天井点検路');
  await page.getByRole('button', { name: /証拠・証言/ }).click();
  await expect(page.locator('#book-content')).toContainText('高槻 千景');
  expect(errors).toEqual([]);
  await page.screenshot({ path: 'test-results/desktop-journal.png', fullPage: true });
});
test('report form confirms arbitrary three, locks them, and completes final case', async ({
  page,
}) => {
  const e = fullSave();
  const ids = [caseId(7), caseId(23), caseId(14)];
  await page.addInitScript(
    (save) => localStorage.setItem('mbr-investigation-v4', save),
    e.exportSave(),
  );
  await page.goto('/');
  await page.getByRole('button', { name: 'リポート', exact: true }).click();
  for (const id of ids)
    for (const [field, value] of Object.entries(solutions[id]))
      await page.locator(`[data-case="${id}"] [data-field="${field}"]`).selectOption(value);
  await expect(page.locator('#confirmed-count')).toHaveText('03');
  await expect(page.locator(`[data-case="${ids[0]}"] [data-field="victim"]`)).toBeDisabled();
  const completed = fullSave();
  for (const [id, answer] of Object.entries(solutions)) completed.setReport(id, answer);
  completed.checkReports();
  await page.evaluate((save) => {
    localStorage.setItem('mbr-investigation-v4', save);
  }, completed.exportSave());
  // Navigate in a fresh context without the original seed script.
  const final = await page.context().browser().newPage();
  await final.addInitScript(() => localStorage.setItem('mbr-preferred-edition', '4'));
  await final.goto('/');
  await final.evaluate(
    (save) => localStorage.setItem('mbr-investigation-v4', save),
    completed.exportSave(),
  );
  await final.reload();
  await final.getByRole('button', { name: 'リポート', exact: true }).click();
  await expect(final.locator('#confirmed-count')).toHaveText('40');
  await final.getByRole('button', { name: '最終出席簿を閉じる' }).click();
  await expect(final.locator('#book-content')).toContainText('灯の通報');
  for (const name of ['綾が原稿を書く', '二人の光が消える', '端末から紙が届く'])
    await final.getByRole('button', { name }).click();
  await expect(final.locator('.v-receipt')).toContainText('23:00');
  await expect(final.locator('.roll-grid button')).toHaveCount(40);
  await final.locator('.roll-grid button').last().click();
  await expect(final.locator('.roll-ticket')).toContainText('灯が笑った');
  await final.close();
});
test('mobile canvas, map and journal remain within viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.getByRole('button', { name: '島へ届いた調査資料', exact: false }).click();
  await expect(page.locator('canvas')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: 'test-results/mobile-exploration.png', fullPage: true });
  await page.getByRole('button', { name: '地図', exact: true }).click();
  await page.getByRole('button', { name: '温室・水路縁 未訪問' }).click();
  await expect(page.locator('#location-name')).toHaveText('温室・水路縁');
});

test('search only collected text, compare across filters and return to the same draft', async ({
  page,
}) => {
  const e = new Investigation(editions[4].data);
  e.state.started = true;
  e.collect('arrival');
  e.travel('infirmary', { jump: true });
  const marker = gameData.markers.find((m) => m.node === 'infirmary');
  e.discover(marker.id);
  e.finishReplay(marker.caseId);
  e.collect('e07b');
  await page.setViewportSize({ width: 360, height: 760 });
  await page.addInitScript(
    (save) => localStorage.setItem('mbr-investigation-v4', save),
    e.exportSave(),
  );
  await page.goto('/');
  await page.locator('#reports-tab').click();
  const report = page.locator(`[data-case="${marker.caseId}"]`);
  await report.locator('[data-field=victim]').selectOption('p04');
  const stored = () => page.evaluate(() => localStorage.getItem('mbr-investigation-v4'));
  const before = await stored();
  await report.locator('.crosslink').click();
  const query = page.getByRole('searchbox');
  await query.fill('寝台下の制服');
  await expect(page.locator('.record-card')).toHaveCount(0);
  await query.fill('白石環　０９：３２');
  await expect(page.locator('.record-card')).toHaveCount(2);
  await page.locator('[data-pin="t07a"]').click();
  await query.fill('天井蓋　保健室');
  await page.locator('[data-pin="e07b"]').click();
  await page.getByRole('button', { name: '条件を解除' }).click();
  await expect(page.locator('[data-pin="arrival"]')).toBeDisabled();
  await page.getByRole('button', { name: '比較 2/2' }).click();
  await expect(query).toBeHidden();
  await expect(page.locator('.record-card')).toHaveCount(2);
  await expect(page.locator('.record-card h3').first()).toContainText('白石 環');
  await expect(page.locator('.record-card h3').last()).toContainText('天井蓋の白粉');
  await expect(page.locator('#book')).toBeVisible();
  expect(await page.locator('#book').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.screenshot({ path: 'test-results/compare-mobile.png' });
  await page.getByRole('button', { name: 'リポートに戻る' }).click();
  await expect(report.locator('[data-field=victim]')).toHaveValue('p04');
  await expect(page.locator('.report-references .record-card')).toHaveCount(2);
  expect(await stored()).toEqual(before);
  await page.locator('#close-book').click();
  await page.locator('#journal-tab').click();
  await page.getByRole('button', { name: '比較 2/2' }).click();
  await page.locator('[data-pin="e07b"]').click();
  await page.locator('[data-pin="t07a"]').click();
  await expect(query).toBeVisible();
  await expect(page.getByRole('button', { name: '比較 0/2' })).toBeDisabled();
});

test('full journal supports time order and two cards from different cases', async ({ page }) => {
  const e = fullSave();
  await page.addInitScript(
    (save) => localStorage.setItem('mbr-investigation-v4', save),
    e.exportSave(),
  );
  await page.goto('/');
  await page.locator('#journal-tab').click();
  await expect(page.locator('.record-card')).toHaveCount(e.state.records.length);
  await page.getByLabel('表示順').selectOption('time');
  const listed = await page
    .locator('[data-pin]')
    .evaluateAll((items) => items.map((item) => item.dataset.pin));
  expect(listed).toEqual(e.getRecords().map((record) => record.id));
  const first = e.getRecords().find((record) => record.cases.length);
  const second = e
    .getRecords()
    .find((record) => record.cases.length && !record.cases.includes(first.cases[0]));
  for (const record of [first, second]) {
    await page.getByRole('combobox', { name: '事件', exact: true }).selectOption(record.cases[0]);
    await page.locator(`[data-pin="${record.id}"]`).click();
  }
  await page.getByRole('button', { name: '比較 2/2' }).click();
  await expect(page.locator('.record-card')).toHaveCount(2);
  await page.screenshot({ path: 'test-results/compare-desktop.png' });
});
