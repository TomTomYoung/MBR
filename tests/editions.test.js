import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Investigation } from '../src/engine.js';
import { editions, DEFAULT_EDITION } from '../src/data/editions.js';
import { replaySounds } from '../src/data/media.js';
import { solutions } from '../src/data/solutions.js';
import { EditionStorage, EDITION_KEY, investigationFromSave } from '../src/edition-storage.js';

const memoryStorage = () => {
  const values = new Map();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
};
const legacySave = () => {
  const e = new Investigation(editions[1].data);
  e.collect('arrival');
  e.travel('infirmary', { jump: true });
  e.state.started = true;
  e.state.notes = '初版のメモ';
  const state = { ...e.state };
  delete state.edition;
  return JSON.stringify(state);
};

test('the complete first-edition data remains identical to the pre-edition release', () => {
  const { edition, ...data } = editions[1].data;
  assert.equal(edition, 1);
  assert.equal(
    createHash('sha256').update(JSON.stringify(data)).digest('hex'),
    '335e0d9f3ea564afdc8d04de9779309aa3c272aa23447d6891dc71640a12987f',
  );
});

test('edition 2 rewrites every scene, record and location without changing the investigation graph', () => {
  const first = editions[1].data;
  const second = editions[2].data;
  const proseKeys = new Set(['text', 'description', 'intro', 'ending', 'edition']);
  const structural = (data) =>
    JSON.parse(JSON.stringify(data, (key, value) => (proseKeys.has(key) ? undefined : value)));
  assert.deepEqual(structural(second), structural(first));
  for (const [i, scene] of second.cases.entries())
    scene.lines.forEach((line, j) =>
      assert.notEqual(line.text, first.cases[i].lines[j].text, `${scene.id}:${j}`),
    );
  for (const [i, record] of second.records.entries())
    assert.notEqual(record.text, first.records[i].text, record.id);
  for (const [i, node] of second.nodes.entries())
    assert.notEqual(node.description, first.nodes[i].description, node.id);
  assert.notDeepEqual(second.intro, first.intro);
  assert.notDeepEqual(second.ending, first.ending);
});

for (const { id, data } of Object.values(editions)) {
  test(`edition ${id}: all content is reachable, forty reports complete, saves round-trip`, () => {
    const engine = new Investigation(data);
    for (let round = 0; round < 25; round++) {
      const before = engine.state.records.length;
      for (const node of [...engine.state.unlocked]) {
        engine.travel(node, { jump: true });
        for (const marker of data.markers.filter((m) => m.node === node)) {
          engine.discover(marker.id);
          engine.finishReplay(marker.caseId);
        }
        for (const record of engine.availableEvidence()) engine.collect(record.id);
      }
      if (engine.state.records.length === before) break;
    }
    assert.equal(engine.state.unlocked.length, 41);
    assert.equal(engine.state.found.length, 40);
    assert.equal(engine.state.seenMarkers.length, 43);
    assert.equal(engine.state.replayed.length, 40);
    assert.equal(engine.state.records.length, data.records.length);
    const answers = Object.entries(solutions);
    for (const [caseId, answer] of answers.slice(0, 39)) engine.setReport(caseId, answer);
    assert.equal(engine.checkReports().confirmed.length, 39);
    engine.setReport(...answers[39]);
    assert.equal(engine.checkReports().complete, true);
    const restored = investigationFromSave(engine.exportSave());
    assert.deepEqual(restored.state, engine.state);
    assert.equal(restored.data.edition, id);
  });

  test(`edition ${id}: testimony, living speakers and objective audio lines remain aligned`, () => {
    const roster = JSON.parse(
      readFileSync(new URL('../doc/scenario/original-40.json', import.meta.url)),
    ).roster;
    for (const c of data.cases) {
      const spoken = c.lines.filter((l) => l.speaker);
      spoken.forEach((line, i) => {
        const record = data.records.find((r) => r.id === c.testimony[i]);
        assert.equal(record.text, line.text);
        assert.equal(record.speaker, line.speaker);
        const person = roster.find((p) => `p${String(p.id).padStart(2, '0')}` === line.speaker);
        assert.equal(record.spokenAt, line.spokenAt ?? c.discoveryAt);
        assert(
          record.spokenAt && record.spokenAt <= c.discoveryAt && record.spokenAt < person.deathAt,
          `${c.id}: ${line.speaker}`,
        );
      });
    }
    for (const cue of Object.keys(replaySounds)) {
      const [caseId, line] = cue.split(':');
      const lines = data.cases.find((c) => c.id === caseId).lines;
      const target = id >= 5 ? lines.find((l) => l.cue === replaySounds[cue]) : lines[Number(line)];
      assert.equal(target.speaker, null);
    }
  });
}

test('default is latest even with a legacy save; switching preserves independent progress and notes', () => {
  const storage = memoryStorage();
  const old = legacySave();
  storage.setItem(editions[1].saveKey, old);
  const session = new EditionStorage(storage);
  assert.equal(session.edition.id, DEFAULT_EDITION);
  assert.equal(session.engine.state.node, 'gate');
  assert.equal(storage.getItem(editions[1].saveKey), old);
  session.engine.state.notes = '最新版のメモ';
  session.engine.collect('arrival');
  session.engine.travel('studio', { jump: true });
  session.select(1);
  assert.equal(session.engine.state.node, 'infirmary');
  assert.equal(session.engine.state.notes, '初版のメモ');
  assert.equal(storage.getItem(EDITION_KEY), '1');
  assert.equal(new EditionStorage(storage).edition.id, 1);
  session.select(2);
  assert.equal(session.engine.state.node, 'gate');
  session.engine.state.notes = '第2版のメモ';
  session.select(DEFAULT_EDITION);
  assert.equal(new EditionStorage(storage).edition.id, DEFAULT_EDITION);
  assert.equal(session.engine.state.node, 'studio');
  assert.equal(session.engine.state.notes, '最新版のメモ');
  session.engine.reset();
  session.save();
  session.select(2);
  assert.equal(session.engine.state.notes, '第2版のメモ');
  session.select(1);
  assert.equal(session.engine.state.node, 'infirmary');
  assert.equal(session.engine.state.notes, '初版のメモ');
});

test('legacy exports route to edition 1; a mismatched or unknown edition never loads over current progress', () => {
  assert.equal(investigationFromSave(legacySave()).state.edition, 1);
  const latest = new Investigation();
  latest.collect('arrival');
  const before = latest.exportSave();
  assert.throws(() => latest.loadSave(legacySave()), /別の版/);
  assert.equal(latest.exportSave(), before);
  for (const edition of [0, 7, null, '2', {}, '__proto__']) {
    assert.throws(() => investigationFromSave(JSON.stringify({ ...latest.state, edition })));
  }
});

test('corrupt destination save leaves the selected edition, storage and progress untouched', () => {
  const storage = memoryStorage();
  const session = new EditionStorage(storage);
  session.engine.collect('arrival');
  session.engine.state.notes = 'keep';
  session.save();
  storage.setItem(editions[1].saveKey, 'broken');
  const before = [...storage.values];
  const engineBefore = session.engine.exportSave();
  assert.throws(() => session.select(1));
  assert.equal(session.edition.id, DEFAULT_EDITION);
  assert.equal(session.engine.exportSave(), engineBefore);
  assert.deepEqual([...storage.values], before);
});

test('unavailable browser storage still keeps all editions in memory and reports save failure', () => {
  const unavailable = () => {
    throw new Error('blocked');
  };
  const session = new EditionStorage({ getItem: unavailable, setItem: unavailable });
  session.engine.state.notes = '最新版を保持';
  session.select(2);
  session.engine.state.notes = '第2版を保持';
  assert.equal(session.save(), false);
  session.select(1);
  session.engine.state.notes = '初版を保持';
  session.select(2);
  assert.equal(session.engine.state.notes, '第2版を保持');
  session.select(DEFAULT_EDITION);
  assert.equal(session.engine.state.notes, '最新版を保持');
  assert.match(session.warning, /保存ができません/);
  session.select(1);
  assert.equal(session.engine.state.notes, '初版を保持');
});

test('invalid preference falls back to latest and cross-edition import replaces only its destination', () => {
  const storage = memoryStorage();
  storage.setItem(EDITION_KEY, '99');
  const session = new EditionStorage(storage);
  assert.equal(session.edition.id, DEFAULT_EDITION);
  session.engine.state.notes = 'latest';
  session.activate(investigationFromSave(legacySave()));
  session.save();
  assert.equal(session.edition.id, 1);
  session.select(DEFAULT_EDITION);
  assert.equal(session.engine.state.notes, 'latest');
  const savedFirst = investigationFromSave(storage.getItem(editions[1].saveKey));
  assert.equal(savedFirst.state.notes, '初版のメモ');
});

test('edition 3 changes every passage and preserves edition 2 and the investigation rules', () => {
  const old = editions[2].data;
  const latest = editions[3].data;
  assert.equal(DEFAULT_EDITION, Math.max(...Object.values(editions).map((e) => e.id)));
  assert.equal(new Investigation().data, editions[DEFAULT_EDITION].data);
  assert.equal(
    createHash('sha256').update(JSON.stringify(old)).digest('hex'),
    'b7dab03a7967cae4039fca3fd45e74782d607ce0f0e957f3943f7ffd1cbb6e01',
  );
  function structure(data) {
    const { edition, intro, ending, weapons, ...rest } = structuredClone(data);
    for (const node of rest.nodes) delete node.description;
    for (const scene of rest.cases) for (const line of scene.lines) delete line.text;
    for (const record of rest.records) {
      delete record.title;
      delete record.text;
      if (record.id === 't40x0') delete record.source;
    }
    return { ...rest, itemIds: weapons.map((item) => item.id).sort() };
  }
  assert.deepEqual(structure(latest), structure(old));
  assert.equal(latest.records.length, 240);
  for (const [i, r] of latest.records.entries()) assert.notEqual(r.text, old.records[i].text, r.id);
  for (const [i, n] of latest.nodes.entries())
    assert.notEqual(n.description, old.nodes[i].description, n.id);
  for (const [i, scene] of latest.cases.entries())
    scene.lines.forEach((l, j) => assert.notEqual(l.text, old.cases[i].lines[j].text, scene.id));
  assert.notDeepEqual(latest.intro, old.intro);
  assert.notDeepEqual(latest.ending, old.ending);
});

test('edition 3 journal and reports use the same inventory numbers independent of roll call', () => {
  const { weapons, cases, records } = editions[3].data;
  const codes = new Map();
  for (const [index, item] of weapons.entries()) {
    if (item.id === 'none') continue;
    const code = item.name.split('｜')[0];
    assert.match(code, /^[WG]\d{3}$/);
    assert.equal(code[0], item.id[0]);
    assert.ok(Number(code.slice(-2)) > 40);
    assert.notEqual(index + 1, Number(item.id.slice(1)));
    codes.set(item.id, code);
  }
  assert.equal(new Set(codes.values()).size, 43);
  const text = (id) => records.find((r) => r.id === id).text;
  for (const scene of cases) {
    const { weapon } = solutions[scene.id];
    if (weapon !== 'none')
      assert.ok(
        scene.evidence.some((id) => text(id).includes(codes.get(weapon))),
        scene.id,
      );
  }
  const visible = [...records, ...cases.flatMap((c) => c.lines)].map((r) => r.text).join('\n');
  assert.doesNotMatch(visible, /[WG]\d{2}(?!\d)/);
  for (const id of ['e07c', 'e32b', 'e01b']) assert.ok(text(id).includes(codes.get('W14')), id);
});

test('the opening report can be checked against the time of writing, the incident and filing', () => {
  const { intro, cases, records } = editions[3].data;
  const text = (id) => records.find((r) => r.id === id).text;
  assert.ok(intro.join('').includes(text('t40x0')));
  assert.doesNotMatch(intro.join(''), /予約|22:39|23:00/);
  const final = cases.find((c) => c.testimony.includes('t40x0'));
  assert.doesNotMatch(final.lines.map((l) => l.text).join(''), /予約/);
  assert.match(text('e40b'), /作成 22:39.*予約提出 23:00/);
  assert.match(text('e39b'), /22:53:58.*22:54/);
});
