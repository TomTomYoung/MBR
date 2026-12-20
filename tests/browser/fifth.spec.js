import { editions } from '../../src/data/editions.js';
import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';
import { solutions } from '../../src/data/solutions.js';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('mbr-preferred-edition', '5'));
});

test('read the infirmary on a phone, switch modes, interrupt, then finish and reopen the saved journal', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#book-content')).toContainText('綿貫要');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.locator('[data-key="arrival"]').click();
  await page.locator('#map-tab').click();
  await page.getByRole('button', { name: '保健室 未訪問' }).click();
  await page.getByRole('button', { name: '人型を調べる：寝台の下の人型' }).click();
  const start = page.getByRole('button', { name: '再現する：寝台の下の人型' });
  await start.click();
  await page.locator('#next-line').click();
  await page.locator('#read-scene').click();
  const story = page.locator('#scene-prose');
  await expect(story).toContainText('透と決めた合図');
  await expect(story).toContainText('講堂からの伝言');
  await expect(story).toContainText('09:34');
  expect(
    await story.evaluate((p) => p.scrollWidth <= p.clientWidth + 1 && p.clientHeight > 200),
  ).toBeTruthy();
  await page.locator('#read-scene').click();
  await expect(page.locator('#replay-text')).toContainText('約束の時間');
  await page.locator('#stop-replay').click();
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('mbr-investigation-v5')));
  expect((await state()).replayed).toHaveLength(0);
  await start.click();
  await page.locator('#read-scene').click();
  await page.locator('#next-line').click();
  await page.reload();
  await expect(start).toBeVisible();
  expect((await state()).records).toContain('paper');
  await start.click();
  await expect(story).toBeHidden();
  await expect(page.locator('#replay-text')).toContainText('透と決めた合図');
});
test('the complete fifth edition reaches the ship and the last roll call', async ({ page }) => {
  const e = new Investigation(editions[5].data);
  e.state.started = true;
  for (let last = -1; last !== e.state.records.length; ) {
    last = e.state.records.length;
    for (const node of [...e.state.unlocked]) {
      e.travel(node, { jump: true });
      for (const marker of e.data.markers.filter((m) => m.node === node)) {
        e.discover(marker.id);
        e.finishReplay(marker.caseId);
      }
      for (const r of e.availableEvidence()) e.collect(r.id);
    }
  }
  for (const [id, answer] of Object.entries(solutions)) e.setReport(id, answer);
  e.checkReports();
  await page.addInitScript(
    (save) => localStorage.setItem('mbr-investigation-v5', save),
    e.exportSave(),
  );
  await page.goto('/');
  await page.locator('#reports-tab').click();
  await page.getByRole('button', { name: '最終出席簿を閉じる' }).click();
  for (const name of ['綾が原稿を書く', '綾と要が亡くなる', '端末から紙が届く'])
    await page.getByRole('button', { name }).click();
  await expect(page.locator('.ending')).toContainText('一番の子から、聴かせてもらえませんか');
  await expect(page.locator('.ending .roll-grid button')).toHaveCount(40);
});
