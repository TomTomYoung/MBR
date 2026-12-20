import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defaultGameData as data, editions, DEFAULT_EDITION } from '../src/data/editions.js';
import { morning } from '../src/data/roll.js';
import { evidence } from '../src/data/evidence-v5.js';
import { Investigation } from '../src/engine.js';
import { studies } from '../src/studies.js';

const previous = editions[4].data;
test('the fifth edition keeps the published edition, map, investigation gates and case identities', () => {
  assert.equal(DEFAULT_EDITION, 5);
  assert.equal(
    createHash('sha256').update(JSON.stringify(previous)).digest('hex'),
    'acaca35afcad163a6e6e48db521e422c98317facad164a06e6271bc81a813838',
  );
  assert.deepEqual(data.markers, previous.markers);
  const topology = (items) => items.map(({ id, exits, requiresAny }) => [id, exits, requiresAny]);
  assert.deepEqual(topology(data.nodes), topology(previous.nodes));
  const scene = (items) =>
    items.map(({ id, node, discoveryAt, discoverers, evidence }) => ({
      id,
      node,
      discoveryAt,
      discoverers,
      evidence,
    }));
  assert.deepEqual(scene(data.cases), scene(previous.cases));
  const engine = new Investigation();
  assert.throws(() => engine.loadSave(new Investigation(previous).exportSave()), /別の版/);
});
test('each discovery, portrait, place and object has a full new passage', () => {
  const records = new Map(data.records.map((r) => [r.id, r]));
  assert.equal(data.records.length, 340);
  assert.equal(records.size, data.records.length);
  assert.equal(data.morning.length, 40);
  data.morning.forEach((entry, i) => assert(entry && entry !== morning[i]));
  for (const n of data.nodes)
    assert(
      n.description && n.description !== previous.nodes.find((old) => old.id === n.id).description,
    );
  for (const n of data.nodes) for (const id of n.requiresAny) assert(records.has(id));
  const clues = previous.records.filter((r) => r.kind === 'evidence');
  assert.equal(Object.keys(evidence).length, clues.length);
  for (const old of clues) {
    const { text, ...r } = records.get(old.id);
    assert(text && text !== old.text);
    assert.deepEqual(
      [r.node, r.requiresFound, r.requiresReplay],
      [old.node, old.requiresFound, old.requiresReplay],
    );
  }
  for (const study of studies)
    for (const id of study.requires) assert.equal(records.get(id)?.kind, 'evidence');
  const roster = JSON.parse(
    readFileSync(new URL('../doc/scenario/original-40.json', import.meta.url)),
  ).roster;
  for (const c of data.cases) {
    assert(c.chapter);
    assert(c.lines.map((l) => l.text).join('').length >= 500, c.id);
    assert(c.lines.every((l) => l.text && !/^[@!]|^\d+ /.test(l.text)));
    assert(c.lines.every((l) => !l.speaker || !l.cue));
    if (!c.discoveryAt) assert(!c.lines.some((l) => l.speaker));
    for (const id of c.testimony) {
      const r = records.get(id);
      if (r.spokenAt) assert(r.spokenAt < roster[Number(r.speaker.slice(1)) - 1].deathAt, id);
    }
  }
  const opening = data.intro.join('');
  assert(opening.indexOf('副委員長、綿貫要') < opening.indexOf('要を倒しました'));
  const paragraph = data.cases
    .find((c) => c.id === 'case-37')
    .lines.map((l) => l.text)
    .join('');
  assert.match(paragraph, /名札|保健委員/);
  assert.match(paragraph, /人形.*シャツの裾.*つかえた.*脚をつかみ.*扉が開いた.*透は壁.*全館/);
});
