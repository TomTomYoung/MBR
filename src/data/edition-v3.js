import { caseId } from './game.js';
import { scenesV3 } from './case-text-v3.js';
import { descriptionsV3, introV3, endingV3, sharedV3 } from './world-text-v3.js';

// Printed inventory labels are independent of roll call and of the order in the picker.
// Keys remain stable in saves, references and scoring, even across editions.
const labels = new Map(
  [
    670, 798, 399, 158, 865, 779, 554, 746, 155, 268,
    550, 461, 549, 970, 298, 561, 982, 148, 687, 966,
    691, 492, 850, 681, 987, 472, 986, 165, 395, 278,
    464, 957, 766, 449, 452, 244, 699, 788, 347, 791,
  ].map((number, i) => [`W${String(i + 1).padStart(2, '0')}`, `W${number}`]),
);
labels.set('G13', 'G752');
labels.set('G17', 'G493');
labels.set('G30', 'G856');

function print(text) {
  if (!text?.trim()) throw new Error('第3版の本文が空です。');
  return text.replace(/[WG]\d+/g, (id) => {
    if (!labels.has(id)) throw new Error(`第3版の管理番号がありません: ${id}`);
    return labels.get(id);
  });
}

export function makeThirdEdition(first) {
  const data = structuredClone(first);
  data.edition = 3;
  data.intro = introV3.map(print);
  data.ending = endingV3.map(print);
  for (const n of data.nodes) n.description = print(descriptionsV3[n.id]);

  for (const item of data.weapons) {
    if (item.id === 'none') continue;
    const title = item.name.replace(/^W\d+｜/, '');
    item.name = print(item.id) + '｜' + title;
  }
  const order = (item) => item.id === 'none' ? 'Z' : item.id[0] === 'G' ? 'X' : 'W';
  data.weapons.sort((a, b) => order(a).localeCompare(order(b)) || a.name.localeCompare(b.name));

  const records = new Map(data.records.map((r) => [r.id, r]));
  const scenes = new Map(data.cases.map((c) => [c.id, c]));
  function write(id, [title, text]) {
    Object.assign(records.get(id), { title: print(title), text: print(text) });
  }
  for (const [victim, draft] of Object.entries(scenesV3)) {
    const scene = scenes.get(caseId(Number(victim)));
    if (!scene || draft.lines.length !== scene.lines.length || draft.clues.length !== 3)
      throw new Error(`第3版の再現か証拠が不足しています: ${victim}`);
    let spoken = 0;
    scene.lines.forEach((line, i) => {
      line.text = print(draft.lines[i]);
      if (line.speaker) records.get(scene.testimony[spoken++]).text = line.text;
    });
    draft.clues.forEach((pair, i) => write(scene.evidence[i], pair));
    scenes.delete(scene.id);
  }
  if (scenes.size) throw new Error('第3版に未収録の事件があります。');
  for (const [id, pair] of Object.entries(sharedV3)) write(id, pair);
  records.get('t40x0').source = '最終報告室の用紙／作成欄の時刻';
  return data;
}
