import { editions } from '../../src/data/editions.js';
import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem('mbr-preferred-edition'))
      localStorage.setItem('mbr-preferred-edition', '4');
  });
});

test('the fourth edition links sources to hypotheses and keeps its notebook across reloads', async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const e = new Investigation(editions[4].data);
  for (let step = 0; step < 20; step++) {
    const count = e.state.records.length;
    for (const node of [...e.state.unlocked]) {
      e.travel(node, { jump: true });
      for (const m of e.data.markers.filter((m) => m.node === node)) {
        e.discover(m.id);
        e.finishReplay(m.caseId);
      }
      for (const r of e.availableEvidence()) e.collect(r.id);
    }
    if (count === e.state.records.length) break;
  }
  e.state.started = true;
  await page.addInitScript((save) => {
    const key = 'mbr-investigation-v4';
    if (!localStorage.getItem(key)) localStorage.setItem(key, save);
  }, e.exportSave());
  await page.goto('/');
  const book = page.locator('#book');
  const click = (name) => book.getByRole('button', { name, exact: true }).click({ timeout: 10000 });
  const fits = async () =>
    expect(await book.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.locator('#people-tab').click();
  await expect(page.locator('.v-portrait')).toHaveCount(40);
  await page.locator('.v-portrait').first().click();
  await expect(book.locator('.standing')).toBeVisible();
  await page.getByLabel('この人のメモ').fill('鍵紐を確かめる');
  await page.screenshot({ path: 'test-results/profile.png' });
  await page.locator('#close-book').click();
  await page.locator('#journal-tab').click();
  await click('現場を検証');
  const diagram = book.locator('.desk select').first();
  await expect(diagram.locator('option')).toHaveCount(13);
  await diagram.selectOption('展示ホールの床');
  await click('一打の瞬間');
  await expect(book.locator('.caption4')).toContainText('目盛り６');
  await page.screenshot({ path: 'test-results/floor.png' });
  await page.setViewportSize({ width: 390, height: 844 });
  await fits();
  await page.screenshot({ path: 'test-results/floor-phone.png' });
  await diagram.selectOption('横断幕の記録');
  await book.locator('input[type=range]').fill('7');
  await expect(book.locator('.caption4')).toContainText('小指に絡む');
  await click('品物を追う');
  await book.locator('.desk select').first().selectOption('W14');
  await book.getByRole('combobox', { name: '所持者', exact: true }).first().selectOption('p14');
  await book.locator('.v-order').first().locator('button').last().click();
  await expect(book.getByRole('combobox', { name: '所持者', exact: true }).nth(1)).toHaveValue(
    'p14',
  );
  await fits();
  await click('時系列');
  await expect(book.locator('.v-event')).toHaveCount(e.getRecords({ kind: 'testimony' }).length);
  await click('証拠・証言');
  await page.getByRole('searchbox').fill('月印の拳銃');
  for (const id of ['e07c', 'e32b']) await page.locator('[data-pin=' + id + ']').click();
  await click('比較 2/2');
  await book.locator('.v-connect select').first().selectOption({ index: 1 });
  await book.getByLabel('人物の記録にも残す').selectOption('p14');
  await book.getByLabel('事件のリポートにも残す').selectOption(e.records.get('e07c').cases[0]);
  await book.getByLabel('関連のメモ').fill('持ち主が変わる');
  await fits();
  await click('関連を保存');
  await expect(book.locator('.v-pair')).toContainText('持ち主が変わる');
  await book.locator('summary').click();
  await book.getByLabel('仮の名前').fill('逆さの地図');
  await click('仮名を残す');
  await book.getByLabel('この人かもしれない').selectOption('p08');
  await click('人物の記録を開く');
  await expect(book).toContainText('逆さの地図');
  await fits();
  await page.reload();
  await page.locator('#journal-tab').click();
  await click('関連とメモ');
  await expect(book).toContainText('持ち主が変わる');
  await expect(book).toContainText('鍵紐を確かめる');
  await expect(book).toContainText('逆さの地図');
  const { board } = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mbr-investigation-v4')),
  );
  expect(board.links[0].from).not.toBe('');
  expect(Object.values(board.custody)[0].holder).toBe('p14');
  expect(board.orders.W14.length).toBeGreaterThan(1);
  expect(board.aliases[0].person).toBe('p08');
  expect(errors).toEqual([]);
});
