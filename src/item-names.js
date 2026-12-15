import { editions } from './data/editions.js';
import { weapons } from './data/people.js';

// A mark stays with the item when it changes hands. Never derive it from a
// character, an incident or the order of the roll call.
const marks = {
  W01: '星',
  W28: '花',
  W03: '鳥',
  W11: '葉',
  W07: '菱',
  W35: '丸',
  W08: '桜',
  W10: '羽根',
  W14: '月',
  W38: '蝶',
  W39: '扇',
  W40: '鈴',
  W19: '波',
  W33: '雲',
};
const names = new Map();
const groups = new Map();
for (const { id, name } of weapons) {
  const base = name.replace(/^W\d+｜/, '').replace(/^架空の毒薬([PQ])（.*）$/, '支給薬$1');
  names.set(id, marks[id] ? marks[id] + '印の' + base : base);
  groups.set(id, (id === 'none' ? '2' : id.startsWith('G') ? '1' : '0') + base);
}

// Show like items together. The select value remains the original save key.
export const itemOptions = [...names].sort(
  ([a, x], [b, y]) => groups.get(a).localeCompare(groups.get(b), 'ja') || x.localeCompare(y, 'ja'),
);

// Each edition keeps its published text and codebook for saves and scenario
// audits. Resolve printed labels to the same internal keys before editing prose.
const keys = new Map();
for (const { data } of Object.values(editions)) {
  for (const { id, name } of data.weapons) {
    const code = name.match(/^[WG]\d+(?=｜)/)?.[0];
    if (code) keys.set(code, id);
  }
}

// Some older passages already give the item's name beside its code.
const phrases = [
  ['大型ドライバーにはW32の刻印', 'W32には刻印'],
  ['支給票W18は戸塚泉', 'W18の支給票には戸塚泉の名'],
  ['W09の金属バット', 'W09'],
  ['大型辞典W16', 'W16'],
  ['W36の剃刀', 'W36'],
  ['W03の小型クロスボウ', 'W03'],
  ['W33のクロスボウ', 'W33'],
  ['W17のレンチ', 'W17'],
  ['W31、調律用鉄槌', '「W31」'],
  ['奏の支給品W31は打撃用の工具である', '奏に支給されたのはW31だ'],
  ['支給薬はW24', '支給票には「W24」とある'],
  ['支給銃W30', '支給されたW30'],
  ['跳ね橋G13', 'G13'],
  ['可動壁の一回権G04', '可動壁の一回権'],
  ['遥のG08による表示切替', '遥による案内表示の切り替え'],
  ['G08で表示を切り替える', '案内表示を切り替える'],
  ['呼出しキーG09', '呼出しキー'],
  ['閲覧鍵G33', '閲覧鍵'],
  ['副鍵G39', '副鍵'],
  ['寺崎誠のG17認証と', 'G17の認証欄に寺崎誠の名がある。続いて、'],
  ['銃の番号はW14、支給票の受領署名は高槻千景。', 'W14の支給票に高槻千景の署名がある。'],
  ['手銛の番号W05を受領片と照合すると', 'W05の受領片を見ると'],
  ['番号はW29', '枠の札には「W29」'],
  ['バットはW09、支給先は', 'W09の支給先は'],
  ['薬の支給番号はW24', '支給票には「W24」とある'],
  ['銃の番号はW39。左から右へ向いている', 'W39が左から右へ向いている'],
  ['手元の拳銃にはW39の番号がある', '手元にあるのはW39だ'],
  ['番号を見れば分かる', '印を見れば分かる'],
  ['番号を読んでみろよ', '印を見てみろよ'],
  ['同じ番号を受け取る', 'その拳銃を受け取る'],
  ['同じ番号が移る', '同じ拳銃が移る'],
  ['新聞腕章の手を離れたW14', '新聞腕章の人物が手放したW14'],
  ['その両手に重なる番号は', 'その両手に重なるのは'],
  ['銃創に残る番号は', '銃創に重なるのは'],
  ['静の手とその番号', '静の手とその銃'],
  ['辞典W16の金属装丁に', 'W16に'],
  ['点検図でこの跳ね橋はG13', '点検図にはG13が描かれている'],
  ['水没試験室G30', 'G30'],
  ['舞台用短剣W02', 'W02'],
  ['調律用鉄槌W31', 'W31'],
  ['レンチW17', 'W17'],
  ['花房椿が扱うQの支給票はW24', '花房椿の支給票には「W24」とある'],
  ['凶器や設備の個体', '凶器や設備の名称'],
];

for (const { id, name } of weapons) {
  const base = name.replace(/^W\d+｜/, '');
  phrases.push([base + id, id]);
}

// Apply the wording once to authored text only. Player notes are never edited.
const rendered = new Map();
export function itemText(text) {
  if (rendered.has(text)) return rendered.get(text);
  let line = text.replace(/[WG]\d+/g, (code) => keys.get(code) ?? code);
  for (const [from, to] of phrases) line = line.replaceAll(from, to);
  const result = line.replace(/[WG]\d+/g, (id) => {
    if (!names.has(id)) throw new Error('表示名のない品があります。');
    return names.get(id);
  });
  rendered.set(text, result);
  return result;
}
