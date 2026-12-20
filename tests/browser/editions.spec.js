import { test, expect } from '@playwright/test';
import { Investigation } from '../../src/engine.js';
import { editions } from '../../src/data/editions.js';

function firstEditionSave() {
  const engine = new Investigation(editions[1].data);
  engine.collect('arrival');
  engine.travel('infirmary', { jump: true });
  engine.state.started = true;
  engine.state.notes = '初版の調査メモ';
  const save = { ...engine.state };
  delete save.edition;
  return JSON.stringify(save);
}

async function options(page) {
  if (await page.locator('#book').isVisible()) await page.locator('#close-book').click();
  await page.locator('#settings-tab').click();
}

test('latest default, legacy restore, text switching and independent progress survive reload', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  const legacy = firstEditionSave();
  await page.evaluate((raw) => localStorage.setItem('mbr-investigation-v1', raw), legacy);
  await page.reload();
  await expect(page.locator('#edition-label')).toHaveText('第6版（最新）');
  await expect(page.locator('#book-content')).toContainText('出席を取ります');
  expect(await page.evaluate(() => localStorage.getItem('mbr-investigation-v1'))).toBe(legacy);
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.getByRole('button', { name: /捜索隊の封筒/ }).click();
  await expect(page.locator('#message')).toContainText('正門');
  await page.locator('#map-tab').click();
  await page.getByRole('button', { name: '温室・水路縁 未訪問' }).click();
  await options(page);
  await page.getByLabel('調査メモ').fill('第6版は温室から');
  await page.getByLabel('プレイする版').selectOption('1');
  await expect(page.locator('#edition-label')).toHaveText('初版');
  await expect(page.locator('#location-name')).toHaveText('保健室');
  await expect(page.getByLabel('調査メモ')).toHaveValue('初版の調査メモ');
  await page.locator('#close-book').click();
  await expect(page.locator('#message')).toHaveText(
    editions[1].data.nodes.find((n) => n.id === 'infirmary').description,
  );
  await page.getByRole('button', { name: '人型を調べる：寝台の下の人型' }).click();
  await page.getByRole('button', { name: '再現する：寝台の下の人型' }).click();
  await expect(page.locator('#replay-text')).toHaveText('寝台を引く音。床に隠された蓋が開く。');
  await page.locator('#stop-replay').click();
  await page.reload();
  await expect(page.locator('#edition-label')).toHaveText('初版');
  await options(page);
  await page.getByLabel('プレイする版').selectOption('6');
  await expect(page.locator('#location-name')).toHaveText('温室・水路縁');
  await expect(page.getByLabel('調査メモ')).toHaveValue('第6版は温室から');
  await page.locator('#close-book').click();
  await page.getByRole('button', { name: '人型を調べる：水路縁の人型' }).click();
  await page.getByRole('button', { name: '再現する：水路縁の人型' }).click();
  await expect(page.locator('#replay-text')).toContainText('温室の戸を押し開けた');
  await page.locator('#stop-replay').click();
  await page.reload();
  await expect(page.locator('#edition-label')).toHaveText('第6版（最新）');
  await expect(page.locator('#location-name')).toHaveText('温室・水路縁');
  expect(errors).toEqual([]);
});

test('options can select all six editions from the initial prologue on mobile', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('1');
  await expect(page.locator('#book-content')).toContainText('島に生存者はいない');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('2');
  await expect(page.locator('#book-content')).toContainText('船を下りてから');
  await expect(page.locator('#edition-label')).toHaveText('第2版');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('3');
  await expect(page.locator('#edition-label')).toHaveText('第3版');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('4');
  await expect(page.locator('#edition-label')).toHaveText('第4版');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('5');
  await expect(page.locator('#edition-label')).toHaveText('第5版');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  await page.getByLabel('プレイする版').selectOption('6');
  await expect(page.locator('#book-content')).toContainText('出席を取ります');
  await page.getByRole('button', { name: 'オプション・版の切替' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  const width = await page
    .locator('#book-content')
    .evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
  expect(width.scroll).toBeLessThanOrEqual(width.client + 1);
  await page.screenshot({ path: 'test-results/mobile-edition-options.png', fullPage: true });
});

test('export names the edition; importing legacy save switches only that edition', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await options(page);
  await page.getByLabel('調査メモ').fill('新版のメモを残す');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'セーブを書き出す' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('hakusho-investigation-v6.json');
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const exported = JSON.parse(Buffer.concat(chunks).toString());
  expect(exported.edition).toBe(6);
  expect(exported.notes).toBe('新版のメモを残す');
  page.once('dialog', async (dialog) => {
    expect(dialog.message()).toContain('初版');
    await dialog.accept();
  });
  await page.locator('input[type=file]').setInputFiles({
    name: 'old-save.json',
    mimeType: 'application/json',
    buffer: Buffer.from(firstEditionSave()),
  });
  await expect(page.locator('#edition-label')).toHaveText('初版');
  await expect(page.locator('#location-name')).toHaveText('保健室');
  await options(page);
  await page.getByLabel('プレイする版').selectOption('6');
  await expect(page.getByLabel('調査メモ')).toHaveValue('新版のメモを残す');
});

test('reset changes only the selected edition and a corrupt other save cannot be overwritten', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.evaluate(
    (raw) => localStorage.setItem('mbr-investigation-v1', raw),
    firstEditionSave(),
  );
  await options(page);
  await page.getByLabel('調査メモ').fill('消すメモ');
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '調査を最初からやり直す' }).click();
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await options(page);
  await expect(page.getByLabel('調査メモ')).toHaveValue('');
  await page.getByLabel('プレイする版').selectOption('1');
  await expect(page.getByLabel('調査メモ')).toHaveValue('初版の調査メモ');
  await page.getByLabel('プレイする版').selectOption('6');
  await page.evaluate(() => localStorage.setItem('mbr-investigation-v1', 'broken'));
  await page.reload();
  await options(page);
  await page.getByLabel('プレイする版').selectOption('1');
  await expect(page.locator('#edition-label')).toHaveText('第6版（最新）');
  await expect(page.getByLabel('プレイする版')).toHaveValue('6');
  await expect(page.locator('#toast')).toContainText('版を切り替えられませんでした');
  expect(await page.evaluate(() => localStorage.getItem('mbr-investigation-v1'))).toBe('broken');
});

test('journal comparisons stay in their edition and are cleared on reset', async ({ page }) => {
  await page.addInitScript(
    (first) => localStorage.setItem('mbr-investigation-v1', first),
    firstEditionSave(),
  );
  await page.goto('/');
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.getByRole('button', { name: /捜索隊の封筒/ }).click();
  await page.locator('#journal-tab').click();
  await page.getByRole('searchbox').fill('正門');
  await page.locator('[data-pin="arrival"]').click();
  for (const id of ['1', '6']) {
    await options(page);
    await page.getByLabel('プレイする版').selectOption(id);
    await page.locator('#close-book').click();
    await page.locator('#journal-tab').click();
    await expect(page.getByRole('searchbox')).toHaveValue(id === '6' ? '正門' : '');
    await expect(page.locator('[data-pin="arrival"]')).toHaveAttribute(
      'aria-pressed',
      String(id === '6'),
    );
  }
  await options(page);
  page.once('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: '調査を最初からやり直す' }).click();
  await page.getByRole('button', { name: '調査を始める →' }).click();
  await page.locator('#journal-tab').click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByRole('button', { name: '比較 0/2' })).toBeDisabled();
  await expect(page.locator('.record-card')).toHaveCount(0);
});

test('the same named item appears in clues, history, search and existing reports in all editions', async ({
  page,
}) => {
  // The six editions share one browser session so every switch also tests persistence.
  test.setTimeout(120000);
  const saves = {};
  for (const id of [1, 2, 3, 4, 5, 6]) {
    const engine = new Investigation(editions[id].data);
    engine.state.started = true;
    engine.state.notes = 'メモ' + id;
    engine.collect('arrival');
    engine.travel('infirmary', { jump: true });
    const marker = engine.data.markers.find((m) => m.node === 'infirmary');
    engine.discover(marker.id);
    engine.finishReplay(marker.caseId);
    engine.collect('e07b');
    engine.travel('ceiling', { jump: true });
    engine.collect('e07c');
    engine.setReport(marker.caseId, { weapon: 'W14' });
    saves[editions[id].saveKey] = engine.exportSave();
  }
  await page.addInitScript((data) => {
    for (const [key, value] of Object.entries(data)) {
      if (!localStorage.getItem(key)) localStorage.setItem(key, value);
    }
  }, saves);
  await page.goto('/');
  await expect(page.locator('#edition-label')).toHaveText('第6版（最新）');
  for (const id of ['6', '5', '1', '4', '3', '2']) {
    await options(page);
    if (id !== '6') await page.getByLabel('プレイする版').selectOption(id);
    await expect(page.getByLabel('調査メモ')).toHaveValue('メモ' + id);
    await expect(page.locator('#book')).not.toContainText(/管理番号|W番号/);
    await page.locator('#close-book').click();
    await page.locator('[data-key="e07c"]').click();
    await expect(page.locator('#message')).toContainText('月印の拳銃');
    await expect(page.locator('#message')).not.toContainText(/[WG]\d+/);
    await page.locator('#history').click();
    await expect(page.locator('.history')).toContainText('月印の拳銃');
    await page.locator('#close-book').click();
    await page.locator('#journal-tab').click();
    for (const old of ['W970', 'W14']) {
      await page.getByRole('searchbox').fill(old);
      await expect(page.locator('.record-card')).toHaveCount(0);
    }
    await page.getByRole('searchbox').fill('月印の拳銃');
    await page.locator('[data-pin="e07c"]').click();
    await page.locator('#close-book').click();
    await page.locator('#reports-tab').click();
    await expect(page.locator('[data-field="weapon"] option:checked')).toHaveText('月印の拳銃');
    await expect(page.locator('[data-field="weapon"]')).toHaveValue('W14');
    await expect(page.locator('#book')).not.toContainText(/[WG]\d+/);
    await expect(page.locator('.report-references')).toContainText('月印の拳銃');
  }
  await page.reload();
  await expect(page.locator('#edition-label')).toHaveText('第2版');
  await options(page);
  await page.getByLabel('プレイする版').selectOption('6');
  await expect(page.getByLabel('調査メモ')).toHaveValue('メモ6');
});
