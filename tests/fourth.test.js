import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Investigation } from '../src/engine.js';
import { editions } from '../src/data/editions.js';
import { solutions } from '../src/data/solutions.js';
import { morning } from '../src/data/roll.js';
import { studies, readyStudies } from '../src/studies.js';
import { placements } from '../src/placements.js';
import { itemText } from '../src/item-names.js';

const data = editions[4].data;

test('v3 is frozen and the fourth edition still uses the same 40 incident identities', () => {
  assert.equal(
    createHash('sha256').update(JSON.stringify(editions[3].data)).digest('hex'),
    '67fe4fc4851823b6df147a665d81fc99748b999db926bbfc462aae34e2679b3f',
  );
  assert.deepEqual(
    data.cases.map((c) => c.id),
    editions[3].data.cases.map((c) => c.id),
  );
  assert.equal(morning.length, 40);
  assert.equal(new Set(morning).size, 40);
  assert.equal(data.records.length, new Set(data.records.map((r) => r.id)).size);
  assert.equal(data.records.length, 277);
  const people = JSON.parse(
    readFileSync(new URL('../doc/scenario/original-40.json', import.meta.url)),
  ).roster;
  for (const r of data.records) {
    if (r.kind === 'testimony' && r.spokenAt)
      assert(r.spokenAt < people.find((p) => p.id === Number(r.speaker.slice(1))).deathAt, r.id);
    // A record can be indexed under multiple cases. Only the primary
    // acquisition scene grants it, especially for testimony.
    for (const id of r.cases)
      assert(
        data.cases.some((c) => c.id === id),
        r.id,
      );
    if (r.cases.length)
      assert(
        data.cases.some((c) => r.cases.includes(c.id) && c[r.kind].includes(r.id)),
        r.id,
      );
  }
  for (const n of data.nodes)
    for (const id of n.requiresAny)
      assert(
        data.records.some((r) => r.id === id),
        id,
      );
});
test('script positions, printed names and the location of each clue are audited independently', () => {
  function counts(d) {
    const records = new Map(d.records.map((r) => [r.id, r]));
    const cases = d.cases;
    const second = cases.filter(
      (c) => c.lines.filter((l) => l.speaker)[1]?.speaker === solutions[c.id].killer,
    ).length;
    const fullName = cases.filter((c) => {
      const p = d.people.find((p) => p.id === solutions[c.id].killer);
      return p && itemText(records.get(c.evidence[2]).text).includes(p.name.replace(' ', ''));
    }).length;
    const onSite = cases.filter((c) =>
      c.evidence.every((id) => records.get(id).node === c.node),
    ).length;
    return [second, fullName, onSite];
  }
  assert.deepEqual(counts(editions[3].data), [33, 28, 30]);
  assert.deepEqual(counts(data), [10, 2, 15]);
  const cast = data.cases.map(
    (c) => new Set(c.lines.filter((l) => l.speaker).map((l) => l.speaker)).size,
  );
  assert(cast.includes(0) && cast.includes(1) && cast.includes(5));
});
test('each study opens only with all of its sources and all views render', () => {
  assert.equal(studies.length, 13);
  assert.equal(readyStudies({ records: [] }).length, 0);
  assert.equal(readyStudies({ records: data.records.map((r) => r.id) }).length, studies.length);
  for (const plate of studies) {
    for (const skip of plate.requires)
      assert(
        !readyStudies({ records: plate.requires.filter((id) => id !== skip) }).includes(plate),
      );
    const last = Array.isArray(plate.options) ? plate.options.length - 1 : plate.options;
    assert.notEqual(plate.draw(0), plate.draw(last));
    for (let p = 0; p <= last; p++) assert.doesNotMatch(plate.draw(p), /NaN|undefined|Infinity/);
  }
});
test('all 43 scene outlines and labels are within the stage and separately selectable', () => {
  for (const n of data.nodes) {
    const spots = placements[n.id] || [];
    assert.equal(spots.length, data.markers.filter((m) => m.node === n.id).length, n.id);
    for (const [i, [x, y, angle]] of spots.entries()) {
      assert(
        x > 110 &&
          x + (spots.length === 1 ? 255 : 125) < 1280 &&
          y > 80 &&
          y < 640 &&
          Number.isFinite(angle),
        n.id,
      );
      for (const [u, v] of spots.slice(i + 1))
        assert(Math.abs(x - u) > 201 || Math.abs(y - v) > 165, n.id);
    }
  }
});
test('board import checks references atomically and survives export and reset', () => {
  const e = new Investigation(data);
  e.collect('arrival');
  e.travel('infirmary', { jump: true });
  const c = e.discover(data.markers.find((m) => m.node === 'infirmary').id);
  e.finishReplay(c.id);
  e.collect('e07b');
  const b = e.state.board;
  b.notes.p08 = '地図';
  b.last = 'p08';
  b.orders.W14 = ['e07b', 'paper'];
  b.aliases.push({ title: '地図の子', memo: '向き', person: 'p08', source: 'e07b' });
  b.links.push({
    a: 'paper',
    b: 'e07b',
    type: '矛盾？',
    memo: '廊下',
    from: '',
    to: '',
    incident: c.id,
    person: 'p14',
  });
  const file = e.exportSave();
  e.reset();
  assert.equal(e.state.board.links.length, 0);
  e.loadSave(file);
  assert.deepEqual(e.state.board, b);
  for (const corrupt of [
    (s) => (s.links[0].a = 'e40b'),
    (s) => (s.links[0].incident = 'case-00'),
    (s) => (s.aliases[0].person = 'p99'),
    (s) => s.orders.W14.push('paper'),
    (s) => (s.notes.p08 = 'x'.repeat(901)),
  ]) {
    const bad = JSON.parse(file);
    corrupt(bad.board);
    assert.throws(() => e.loadSave(JSON.stringify(bad)), /推理手帳/);
    assert.deepEqual(e.state.board, b);
  }
});
