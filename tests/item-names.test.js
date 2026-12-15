import test from 'node:test';
import assert from 'node:assert/strict';
import { editions } from '../src/data/editions.js';
import { solutions } from '../src/data/solutions.js';
import { itemOptions, itemText } from '../src/item-names.js';

const names = new Map(itemOptions);
test('every report choice has a distinct name without a printed inventory code', () => {
  assert.equal(new Set(names.values()).size, itemOptions.length);
  assert.equal(names.get('none'), 'なし（事故）');
  assert.equal(itemOptions.at(-1)[0], 'none');
  for (const name of names.values()) assert.doesNotMatch(name, /[WG]\d+|｜/);
  for (const { data } of Object.values(editions)) {
    assert.deepEqual(new Set(names.keys()), new Set(data.weapons.map((w) => w.id)));
  }
});

for (const { id, data } of Object.values(editions)) {
  test(`edition ${id}: clues and replays retain the exact report names without codes`, () => {
    const prose = [
      ...data.intro,
      ...data.ending,
      ...data.nodes.map((node) => node.description),
      ...data.records.flatMap((record) => [record.title, record.text, record.source ?? '']),
      ...data.cases.flatMap((scene) => scene.lines.map((line) => line.text)),
    ];
    const codes = new Map(data.weapons.map((w) => [w.name.match(/^[WG]\d+/)?.[0] ?? w.id, w.id]));
    for (const text of prose) {
      const shown = itemText(text);
      assert.doesNotMatch(shown, /[WG]\d+|銃の番号|支給番号|番号を読んで|同じ番号|番号を見れば/);
      for (const code of text.match(/[WG]\d+/g) ?? []) {
        if (codes.has(code)) assert.ok(shown.includes(names.get(codes.get(code))), text);
      }
    }
    const clues = new Map(data.records.map((r) => [r.id, itemText(r.text)]));
    for (const scene of data.cases) {
      const key = solutions[scene.id].weapon;
      if (key !== 'none')
        assert.ok(
          scene.evidence.some((id) => clues.get(id).includes(names.get(key))),
          scene.id,
        );
    }
    for (const id of ['e07c', 'e32b', 'e01b']) assert.match(clues.get(id), /月印の拳銃/);
  });
}
