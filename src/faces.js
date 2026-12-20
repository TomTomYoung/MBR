import { people } from './data/game.js';
import { morning } from './data/roll.js';
export function portrait(id, full = false) {
  const i = Number(id.slice(1)) - 1;
  const pic = document.createElement('span');
  pic.className = 'class-photo ' + (i < 20 ? 'first' : 'second') + (full ? ' standing' : '');
  pic.style.backgroundPosition = (i % 5) * 25 + '% ' + (Math.floor((i % 20) / 5) * 100) / 3 + '%';
  pic.setAttribute('role', 'img');
  pic.setAttribute('aria-label', people[i].name + (full ? 'の全身' : 'の写真'));
  return pic;
}
export function attendance(root, ending, el, button, entries = morning, edition) {
  const wrap = el('section', null, 'roll-call'),
    grid = el('div', null, 'roll-grid'),
    ticket = el('div', null, 'roll-ticket'),
    msg = el('p');
  msg.setAttribute('aria-live', 'polite');
  let pos = -1;
  const next = button('点呼を読む', () => select((pos + 1) % 40));
  function select(n) {
    pos = n;
    for (const [i, b] of [...grid.children].entries())
      b.setAttribute('aria-pressed', String(i === n));
    const p = people[n];
    msg.textContent =
      p.name +
      '　／　' +
      p.role +
      '　' +
      (ending && n === 39 && edition !== 6
        ? entries === morning
          ? '「はい。……あ、私がつけるんだった。はい」　隣で、灯が笑った。'
          : '「綾、自分のとこ、空いてるよ」「あ、私がつけるんだった。……はい！」灯に続いて綾も笑った。'
        : entries[n]);
    next.textContent = n === 39 ? '最初の席へ' : '次の席へ →';
  }
  for (const [i, p] of people.entries()) {
    const b = button('', () => select(i));
    b.title = p.name;
    b.append(portrait(p.id));
    grid.append(b);
  }
  msg.textContent =
    edition === 6
      ? ending
        ? '船長と一緒に、朝の点呼をもう一度聴く。'
        : '私には、写真に触れると写っている人の過去が見える。顔を選ぶと、昨日の朝、講堂で点呼を受けたときの姿や声がよみがえる。'
      : ending
        ? '四十人の席が埋まっている。'
        : '点呼の写真　／　顔を選ぶと、朝の様子が浮かぶ。';
  ticket.append(msg, next);
  wrap.append(grid, ticket);
  root.append(wrap);
}
