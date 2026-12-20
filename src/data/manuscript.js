import { caseId, personId } from './game.js';

export function buildManuscriptEdition(
  previous,
  { edition, intro, ending, guidance, places, mornings, manuscript, evidence, supplements },
) {
  const data = structuredClone(previous);
  Object.assign(data, { edition, intro, ending, guidance, morning: mornings });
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
      // Only an explicitly timed line may belong to a different moment from the discovery.
      const words = line.match(/^(\d+)(?:\[([0-2]\d:[0-5]\d)\])? (.+)$/);
      if (!words)
        return {
          speaker: null,
          text: line.replace(/^!/, ''),
          cue: line.startsWith('!') ? cue : null,
        };
      const speaker = personId(+words[1]),
        text = words[3],
        spokenAt = words[2] ?? c.discoveryAt;
      const id = 't' + student.padStart(2, '0') + String.fromCharCode(97 + c.testimony.length);
      data.records.push({
        id,
        kind: 'testimony',
        speaker,
        text,
        spokenAt,
        claimedAt: text.match(/\d\d:\d\d/)?.[0] ?? null,
        node: c.node,
        title: words[2] ? '発見前の会話' : '発見現場での発言',
        source: c.chapter + '（' + c.label + '）',
        cases: [c.id],
      });
      c.testimony.push(id);
      return words[2] ? { speaker, text, spokenAt } : { speaker, text };
    });
    c.testimony.push(...c.supplements);
  }
  if (unfilled.size) throw new Error('未収録の事件があります');
  return data;
}
