import { caseId, personId } from './game.js';
import { intro, ending, guidance, places, mornings, finalReport } from './world-v5.js';
import { manuscript } from './replays-v5.js';
import { evidence } from './evidence-v5.js';

const supplements = {
  paper:
    '白石さん、新聞部の高槻です。廊下を通った人を捜してるなら、私、話せます。九時過ぎから講堂で原稿を書いてたの。最後列の窓から、保健室の戸がよく見えるでしょう。あなたが来るまで、あの廊下を通って保健室に入った人は一人もいなかったわ。',
  t36x: '真琴へ。ガラスの向こうに誰かいます。消灯したら、ここから顔を確かめてみます。絵の返事は窓の下から渡すね。丸が二つなら、そのまま舞台に持っていってください。',
  t20x: '私が名簿に書き足したのは、みんなが言わないでほしいと頼んだことばかりです。私がしたことも、同じように書きます。これを島の外へ送ります。誰の名前も消しません。助けに来た人が、一人でも捜し忘れたら困るからです。七瀬灯',
  news1:
    '音楽室前で宮原奏さんが亡くなりました。支給品の誤作動による事故です。手元の支給品を確認するまで、使用を控えてください。広報係　若槻薫',
  news2:
    '七瀬灯さんは校舎から逃走中の事故で亡くなりました。非常通信室から校外への送信はありません。続報は広報係からお知らせします。若槻薫',
  t40x0: finalReport,
};

export function makeFifthEdition(previous) {
  const data = structuredClone(previous);
  Object.assign(data, { edition: 5, intro, ending, guidance, morning: mornings });
  for (const n of data.nodes) n.description = places[n.id];
  data.records = data.records.filter(
    (r) => r.kind === 'evidence' || Object.hasOwn(supplements, r.id),
  );
  for (const r of data.records) {
    if (r.kind === 'testimony') r.text = supplements[r.id];
    else {
      const entry = evidence[r.id];
      if (!entry) throw new Error('未収録の証拠 ' + r.id);
      [r.title, r.text] = entry;
    }
  }
  const unfilled = new Map(data.cases.map((c) => [c.id, c]));
  for (const section of manuscript.trim().split(/^@/m).slice(1)) {
    const [header, ...lines] = section.trim().split('\n');
    const [student, title] = header.split(' ');
    const c = unfilled.get(caseId(Number(student)));
    if (!c || !unfilled.delete(c.id) || !title)
      throw new Error('発見記録の見出しを確認してください ' + header);
    c.chapter = title;
    const cue = c.lines.find((l) => l.cue)?.cue;
    c.supplements = c.testimony.filter((id) => Object.hasOwn(supplements, id));
    c.testimony = [];
    c.lines = lines.map((line) => {
      const words = line.match(/^(\d+) (.+)$/);
      if (!words)
        return {
          speaker: null,
          text: line.replace(/^!/, ''),
          cue: line.startsWith('!') ? cue : null,
        };
      const speaker = personId(+words[1]),
        text = words[2];
      const id = 't' + student.padStart(2, '0') + String.fromCharCode(97 + c.testimony.length);
      data.records.push({
        id,
        kind: 'testimony',
        speaker,
        text,
        spokenAt: c.discoveryAt,
        claimedAt: text.match(/\d\d:\d\d/)?.[0] ?? null,
        node: c.node,
        title: '発見現場での発言',
        source: c.chapter + '（' + c.label + '）',
        cases: [c.id],
      });
      c.testimony.push(id);
      return { speaker, text };
    });
    c.testimony.push(...c.supplements);
  }
  if (unfilled.size) throw new Error('未収録の事件があります');
  return data;
}
