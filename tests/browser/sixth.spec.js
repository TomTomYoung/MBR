import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';
import { solutions } from '../../src/data/solutions.js';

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
  await expect(story).toContainText('白い人型に手を置くと');
  await expect(story).toContainText('講堂からの伝言');
  await expect(story).toContainText('09:34');
  expect(
    await story.evaluate((p) => p.scrollWidth <= p.clientWidth + 1 && p.clientHeight > 200),
  ).toBeTruthy();
  await page.locator('#read-scene').click();
  await expect(page.locator('#replay-text')).toContainText('救護班の腕章');
  await page.locator('#stop-replay').click();
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('mbr-investigation-v6')));
  expect((await state()).replayed).toHaveLength(0);
  await start.click();
  await page.locator('#read-scene').click();
  await page.locator('#next-line').click();
  await page.reload();
  await expect(start).toBeVisible();
  expect((await state()).records).toContain('paper');
  await start.click();
  await expect(story).toBeHidden();
  await expect(page.locator('#replay-text')).toContainText('白い人型に手を置くと');
});
test('the complete sixth edition reaches the ship and the last roll call', async ({ page }) => {
  const e = new Investigation();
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
    (save) => localStorage.setItem('mbr-investigation-v6', save),
    e.exportSave(),
  );
  await page.goto('/');
  await page.locator('#reports-tab').click();
  await page.getByRole('button', { name: '最終出席簿を閉じる' }).click();
  for (const name of ['綾が原稿を書く', '綾と要が亡くなる', '端末から紙が届く'])
    await page.getByRole('button', { name }).click();
  await expect(page.locator('.ending')).toContainText(
    '四十人目の桐生綾のところにだけ、うさぎがいた',
  );
  await expect(page.locator('.ending .roll-grid button')).toHaveCount(40);
});

test('a reader who skips the prologue gets the rule at the gate before looking at the courtyard photograph', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.roll-ticket')).toContainText('写真に触れると');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.locator('[data-key="arrival"]').click();
  await expect(page.locator('#message')).toContainText('現場に立つと過去の一部が見える');
  await page.locator('#map-tab').click();
  await page.getByRole('button', { name: '中央広場 未訪問' }).click();
  await page.locator('[data-key="rollPhoto"]').click();
  await expect(page.locator('#message')).toContainText(
    '私は中央広場の掲示板で、昨日の集合写真に触れた',
  );
  await page.locator('#history').click();
  await expect(page.locator('.history')).toContainText('灯は字を読もうと');
  await expect(page.locator('.history')).toContainText('また広場の風');
});
