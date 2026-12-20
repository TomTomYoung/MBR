import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defaultGameData as data, editions, DEFAULT_EDITION } from '../src/data/editions.js';
import { morning } from '../src/data/roll.js';
import { evidence } from '../src/data/evidence-v6.js';
import { Investigation } from '../src/engine.js';
import { studies } from '../src/studies.js';

const previous = editions[5].data;
test('the sixth edition keeps the published edition, map, investigation gates and case identities', () => {
  assert.equal(DEFAULT_EDITION, 6);
  assert.equal(
    createHash('sha256').update(JSON.stringify(previous)).digest('hex'),
    '88a1b1d8dc676e419310cf41ca0c3f7d59b3f9f6870eecb7f1974b9027b335e6',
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
  assert.equal(
    data.records.length,
    132 + 6 + data.cases.flatMap((c) => c.lines).filter((l) => l.speaker).length,
  );
  assert.equal(records.size, data.records.length);
  assert.equal(data.morning.length, 40);
  data.morning.forEach((entry, i) =>
    assert(entry && entry !== morning[i] && entry !== previous.morning[i]),
  );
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
    assert.notDeepEqual(c.lines, previous.cases.find((p) => p.id === c.id).lines);
    assert(c.lines.map((l) => l.text).join('').length >= 500, c.id);
    assert(c.lines.every((l) => l.text && !/^[@!]|^\d+ /.test(l.text)));
    assert(c.lines.every((l) => !l.speaker || !l.cue));
    if (!c.discoveryAt) assert(!c.lines.some((l) => l.speaker));
    for (const id of c.testimony) {
      const r = records.get(id);
      if (r.spokenAt) assert(r.spokenAt < roster[Number(r.speaker.slice(1)) - 1].deathAt, id);
    }
  }
  assert.equal(records.get('t37a').spokenAt, '15:04');
  assert.equal(records.get('t37b').spokenAt, '15:04');
  assert.equal(records.get('t37c').spokenAt, '15:04');
  assert.equal(records.get('t37d').spokenAt, '15:14');
  const opening = data.intro.join('');
  assert.match(
    opening,
    /私は過去の出来事を.*声も届かない.*写真の角に指を置いた.*副委員長の綿貫要.*綿貫要を撃ちました/,
  );
  assert.match(records.get('arrival').text, /私には.*過去.*写真.*声は.*届かない.*白い人型/);
  assert.match(
    records.get('rollPhoto').text,
    /私は中央広場.*集合写真に触れた.*昨日の講堂.*灯は.*椅子.*広場の風/,
  );
  assert.equal(
    records.get('t40x0').text,
    opening.split('副委員長の綿貫要')[1].split('「')[1].split('」')[0],
  );
  assert(!opening.includes('うさぎ'));
  assert(data.ending.join('').includes('うさぎ'));
});
