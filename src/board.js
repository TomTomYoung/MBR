// No authored answers enter this layer. References always point into the player's own archive.
export const relations = [
  '矛盾？',
  '同じ物',
  '同じ人物？',
  '受渡し',
  '前後関係',
  '伝聞',
  '同じ音',
  '補足',
];
export function emptyBoard() {
  return { links: [], aliases: [], notes: {}, orders: {}, custody: {}, last: '' };
}
export function readBoard(value, state, people) {
  const fail = () => {
    throw new Error('推理手帳の記録が壊れています。');
  };
  const obj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  const string = (x, n) => typeof x === 'string' && x.length <= n;
  if (
    !obj(value) ||
    !Array.isArray(value.links) ||
    value.links.length > 200 ||
    !obj(value.notes) ||
    !obj(value.orders)
  )
    fail();
  const board = emptyBoard();
  const sources = new Set(state.records);
  const pages = new Set([...state.found, ...people.map((p) => p.id)]);
  if (value.last !== '' && !pages.has(value.last)) fail();
  board.last = value.last;
  for (const [k, text] of Object.entries(value.notes)) {
    if (!pages.has(k) || !string(text, 900)) fail();
    board.notes[k] = text;
  }
  for (const [key, list] of Object.entries(value.orders)) {
    if (
      !string(key, 8) ||
      !/^[WG]\d{2}$/.test(key) ||
      !Array.isArray(list) ||
      list.length > state.records.length ||
      list.some((id) => !sources.has(id)) ||
      new Set(list).size !== list.length
    )
      fail();
    board.orders[key] = list;
  }
  const custody = value.custody ?? {};
  if (!obj(custody) || Object.keys(custody).length > 1200) fail();
  for (const [index, entry] of Object.entries(custody)) {
    if (!/^[WG]\d{2}-/.test(index) || !sources.has(index.slice(4)) || !obj(entry)) fail();
    const clean = {};
    for (const [role, id] of Object.entries(entry)) {
      if (!['recipient', 'holder', 'user'].includes(role) || !people.some((p) => p.id === id))
        fail();
      clean[role] = id;
    }
    board.custody[index] = clean;
  }
  const aliases = value.aliases ?? [];
  if (!Array.isArray(aliases) || aliases.length > 100) fail();
  for (const a of aliases) {
    if (
      !obj(a) ||
      !string(a.title, 48) ||
      !a.title.trim() ||
      !string(a.memo, 260) ||
      (a.person !== '' && !people.some((p) => p.id === a.person)) ||
      (a.source !== '' && !sources.has(a.source))
    )
      fail();
    board.aliases.push({ title: a.title, memo: a.memo, person: a.person, source: a.source });
  }
  for (const link of value.links) {
    if (
      !obj(link) ||
      !sources.has(link.a) ||
      !sources.has(link.b) ||
      link.a === link.b ||
      !relations.includes(link.type) ||
      !string(link.memo, 160) ||
      !string(link.from, 80) ||
      !string(link.to, 80)
    )
      fail();
    const { a, b, type, memo, from, to, person = '', incident = '' } = link;
    if (
      (person !== '' && !people.some((p) => p.id === person)) ||
      (incident !== '' && !state.found.includes(incident))
    )
      fail();
    board.links.push({ a, b, type, memo, from, to, person, incident });
  }
  return board;
}
