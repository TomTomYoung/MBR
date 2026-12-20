import { relations } from './board.js';
import { itemText, itemOptions } from './item-names.js';
import { portrait } from './faces.js';
import { morning } from './data/roll.js';
import { readyStudies, studyView } from './studies.js';
import { people } from './data/game.js';

export function makeDesk({
  engine,
  el,
  button,
  save,
  name,
  label,
  openBook,
  visibleRecord,
  showJournal,
  showReports,
  showPeople,
  selectField,
  travelTo,
}) {
  const { state: s } = engine,
    board = s.board;
  const archive = () => engine.getRecords();
  const display = (r) => visibleRecord(r);
  const record = (id) => display(engine.records.get(id));
  const tabs = {
    journal: '証拠・証言',
    study: '現場を検証',
    time: '時系列',
    item: '品物を追う',
    link: '関連とメモ',
  };
  const list = () => el('div', null, 'v-list');
  function nav(active) {
    const bar = el('div', null, 'v-actions v-nav');
    for (const [tab, title] of Object.entries(tabs)) {
      const b = button(title, () => (tab === 'journal' ? showJournal() : open(tab)));
      b.setAttribute('aria-pressed', active === tab);
      bar.append(b);
    }
    return bar;
  }
  function open(tab, key) {
    const root = openBook(tabs[tab]);
    root.className = 'desk';
    root.append(nav(tab));
    if (tab === 'link') links(root);
    if (tab === 'time') timeline(root, key);
    if (tab === 'study') scene(root, key);
    if (tab === 'item') items(root, key);
  }
  function note(key, caption) {
    const wrap = el('label', caption, 'report-note');
    const area = el('textarea');
    area.rows = 3;
    area.maxLength = 900;
    area.value = board.notes[key] || '';
    area.placeholder = '気になること、次に確かめること…';
    area.addEventListener('input', () => {
      if (area.value) board.notes[key] = area.value;
      else delete board.notes[key];
      board.last = key;
      save();
    });
    wrap.append(area);
    return wrap;
  }
  function lines(r) {
    const c = el('article', null, 'v-entry');
    const title = el('b', r.title);
    c.append(title, el('p', r.text), el('small', r.source));
    return c;
  }
  function scene(root, key) {
    const plates = readyStudies(s);
    root.append(
      el(
        'p',
        '必要な記録が集まると、ここで現場の様子を比べられる。調べる順番やリポートの正誤は問わない。',
        'section-note',
      ),
    );
    if (plates.length) {
      const chosen = plates.find((p) => p.title === key) || plates[0];
      root.append(
        selectField(
          '観測図　' + plates.length + '件',
          plates.map((p) => [p.title, p.title]),
          chosen.title,
          (v) => open('study', v),
        ),
      );
      const spread = el('div', null, 'v-spread'),
        side = list();
      for (const id of chosen.requires) side.append(lines(record(id)));
      spread.append(studyView(chosen, el, button), side);
      root.append(spread);
    }
    const places = engine.data.nodes.filter(
      (n) =>
        s.unlocked.includes(n.id) &&
        engine.data.records.some(
          (r) =>
            r.kind === 'evidence' &&
            r.node === n.id &&
            !s.records.includes(r.id) &&
            (!r.requiresFound || s.found.includes(r.requiresFound)) &&
            (!r.requiresReplay || s.replayed.includes(r.requiresReplay)),
        ),
    );
    root.append(el('h3', 'いま調べられる痕跡がある場所'));
    const where = el('div', null, 'v-actions');
    for (const n of places) where.append(button(n.name, () => travelTo(n.id)));
    if (!places.length)
      where.append(el('p', '未調査の痕跡なし。人型の発見や再現で新しい痕跡が現れることがある。'));
    root.append(where);
  }
  const mentions = (r, p) => {
    const [last, first] = p.name.split(' ');
    const text = itemText(r.text);
    return (
      r.speaker === p.id ||
      text.includes(last) ||
      // Single-character given names also occur in ordinary words.
      // Keep ambiguous written fragments (e.g. 要) available to investigate.
      text.replace(/調律|警告灯|透[けか]|直[前しす]/g, '').includes(first)
    );
  };
  function profile(id) {
    const p = people.find((p) => p.id === id),
      root = openBook('生徒の記録');
    root.className = 'desk';
    const spread = el('div', null, 'v-spread'),
      side = el('div'),
      main = list();
    const recs = archive(),
      own = recs.filter((r) => r.speaker === id);
    const ref = recs.filter((r) => r.speaker !== id && mentions(r, p));
    const bio = el('div', null, 'v-bio'),
      txt = el('div');
    txt.append(
      el('small', '出席番号 ' + id.slice(1) + '　／　' + p.role),
      el('h3', p.name),
      el('p', (engine.data.morning || morning)[Number(id.slice(1)) - 1]),
    );
    bio.append(portrait(id, true), txt);
    side.append(bio, note(id, 'この人のメモ'));
    const actions = el('div', null, 'v-actions');
    actions.append(
      button('名簿に戻る', showPeople),
      button('発言を時刻順に見る', () => open('time', id)),
    );
    side.append(actions, el('h3', 'リポートに書いた仮説'));
    const guesses = Object.entries(s.reports).filter(([, r]) => r.victim === id || r.killer === id);
    if (!guesses.length) side.append(el('p', 'この名前を記入した事件はない。'));
    for (const [key, r] of guesses)
      side.append(
        button(
          (s.confirmed.includes(key) ? '確定　' : '仮説　') +
            label(key) +
            ' ／ ' +
            (r.victim === id ? '被害者' : '加害者'),
          () => showReports(key),
        ),
      );
    aliases(side, id);
    const attributed = board.links.filter((l) => l.person === id);
    for (const l of attributed)
      side.append(el('h3', l.type), el('p', l.memo), lines(record(l.a)), lines(record(l.b)));
    main.append(el('h3', '本人の発言・記入　' + own.length + '件'));
    for (const r of own) main.append(lines(display(r)));
    main.append(
      el('h3', '本文に同じ姓や名前がある記録　' + ref.length + '件'),
      el('small', '取得した資料の文字を照合。人違いの可能性もある。'),
    );
    for (const r of ref) main.append(lines(display(r)));
    spread.append(side, main);
    root.append(spread);
  }
  function timeline(root, id = '') {
    const recs = archive().filter((r) => r.kind === 'testimony' && (!id || r.speaker === id));
    root.append(
      selectField('発言者', [['', '全員'], ...people.map((p) => [p.id, p.name])], id, (v) =>
        open('time', v),
      ),
      el(
        'p',
        '左の時刻は実際に発言・記入した時刻。文中の時刻は本人の主張。時刻が分からない資料は末尾に置く。',
        'section-note',
      ),
    );
    const wrap = list();
    for (const r of recs) {
      const row = el('article', null, 'v-event'),
        body = el('div');
      row.append(el('b', r.spokenAt || '不明'), portrait(r.speaker));
      body.append(
        button(name(r.speaker), () => profile(r.speaker)),
        el(
          'small',
          engine.nodes.get(r.node).name +
            '　' +
            (r.claimedAt ? '話題の時刻 ' + r.claimedAt : r.source),
        ),
        el('p', itemText(r.text)),
      );
      row.append(body);
      wrap.append(row);
    }
    if (!recs.length) wrap.append(el('p', 'まだこの条件の証言を取得していない。'));
    root.append(wrap);
  }
  function items(root, key) {
    const recs = archive().map(display);
    const choices = itemOptions.filter(
      ([id, title]) => id !== 'none' && recs.some((r) => r.text.includes(title)),
    );
    if (!choices.length) {
      root.append(
        el('p', '調べた本文に凶器や設備の名前が出てくると、ここで記録を並べ替えられる。'),
      );
      return;
    }
    const [id, title] = choices.find(([k]) => k === key) || choices[0];
    root.append(
      selectField('本文に残る品物・設備', choices, id, (v) => open('item', v)),
      el(
        'p',
        '記録ごとに支給先、所持者、使用者の仮説を残せる。矢印で受渡しの順に並べてみよう。',
        'section-note',
      ),
    );
    const pool = recs.filter((r) => r.text.includes(title));
    const order = (board.orders[id] || []).filter((k) => pool.some((r) => r.id === k));
    for (const r of pool) if (!order.includes(r.id)) order.push(r.id);
    const area = list();
    root.append(area);
    function render() {
      area.replaceChildren();
      order.forEach((k, i) => {
        const row = el('div', null, 'v-order'),
          tools = el('div', null, 'v-arrows');
        tools.append(el('b', String(i + 1)));
        for (const d of [-1, 1]) {
          const b = button(d < 0 ? '↑' : '↓', () => {
            [order[i], order[i + d]] = [order[i + d], order[i]];
            board.orders[id] = order;
            save();
            render();
            area.children[i + d].querySelector('button:not(:disabled)')?.focus();
          });
          b.disabled = i + d < 0 || i + d >= order.length;
          b.setAttribute('aria-label', record(k).title + (d < 0 ? 'を上へ' : 'を下へ'));
          tools.append(b);
        }
        const card = lines(record(k));
        const index = id + '-' + k;
        const assignment = board.custody[index] || {};
        const fields = el('div', null, 'v-custody');
        for (const [role, caption] of [
          ['recipient', '支給先'],
          ['holder', '所持者'],
          ['user', '使用者'],
        ]) {
          if (id.startsWith('G') && role !== 'user') continue;
          fields.append(
            selectField(
              caption,
              [['', '未定'], ...people.map((p) => [p.id, p.name])],
              assignment[role],
              (v) => {
                if (v) assignment[role] = v;
                else delete assignment[role];
                if (Object.keys(assignment).length) board.custody[index] = assignment;
                else delete board.custody[index];
                save();
              },
            ),
          );
        }
        card.append(fields);
        row.append(tools, card);
        area.append(row);
      });
    }
    render();
  }
  function composer(pair) {
    const form = el('div', null, 'v-connect');
    const [a, b] = pair;
    const fragment = (r, title) => {
      const opts = [
        ['', '記録全体'],
        ...r.text
          .split(/(?<=[。！？])/)
          .filter(Boolean)
          .map((t) => [t.slice(0, 80), t]),
      ];
      const l = selectField(title, opts, '', () => {});
      form.append(l);
      return l.querySelector('select');
    };
    const left = fragment(a, '一枚目の根拠');
    const kind = selectField(
      '関係',
      relations.map((r) => [r, r]),
      relations[0],
      () => {},
    );
    form.append(kind);
    const right = fragment(b, '二枚目の根拠');
    const memo = el('input');
    memo.maxLength = 160;
    memo.placeholder = '理由や疑問をメモ（任意）';
    memo.setAttribute('aria-label', '関連のメモ');
    const status = el('small');
    status.setAttribute('role', 'status');
    const person = selectField(
      '人物の記録にも残す',
      [['', '指定しない'], ...people.map((p) => [p.id, p.name])],
      '',
      () => {},
    );
    const incident = selectField(
      '事件のリポートにも残す',
      [['', '指定しない'], ...s.found.map((key) => [key, label(key)])],
      '',
      () => {},
    );
    form.append(
      memo,
      person,
      incident,
      button(
        '関連を保存',
        () => {
          const entry = {
            a: a.id,
            b: b.id,
            type: kind.querySelector('select').value,
            from: left.value,
            to: right.value,
            memo: memo.value,
            person: person.querySelector('select').value,
            incident: incident.querySelector('select').value,
          };
          if (board.links.some((l) => JSON.stringify(l) === JSON.stringify(entry))) {
            status.textContent = 'この関連は保存済みです。';
            return;
          }
          if (board.links.length >= 200) {
            status.textContent = '関連は200件までです。';
            return;
          }
          board.links.push(entry);
          save();
          open('link');
        },
        'primary',
      ),
      status,
    );
    return form;
  }
  function aliases(root, person = null) {
    if (!person) {
      const section = el('details', null, 'v-entry');
      section.append(el('summary', '仮名で人物を記録する'));
      const title = el('input');
      title.maxLength = 48;
      title.placeholder = '例　地図を逆さに持った子';
      title.setAttribute('aria-label', '仮の名前');
      const memo = el('textarea');
      memo.rows = 2;
      memo.maxLength = 260;
      memo.placeholder = '見かけた場所や、覚えていること';
      memo.setAttribute('aria-label', '仮名のメモ');
      const source = selectField(
        '手掛かり',
        [
          ['', '指定しない'],
          ...archive()
            .map(display)
            .map((r) => [r.id, r.title + '　' + r.text.slice(0, 24)]),
        ],
        '',
        () => {},
      );
      const status = el('p');
      status.setAttribute('role', 'status');
      section.append(
        title,
        memo,
        source,
        button('仮名を残す', () => {
          if (!title.value.trim()) {
            title.focus();
            status.textContent = '仮の名前を記入してください。';
            return;
          }
          if (board.aliases.length >= 100) {
            status.textContent = '仮名は100件までです。';
            return;
          }
          board.aliases.push({
            title: title.value.trim(),
            memo: memo.value,
            person: '',
            source: source.querySelector('select').value,
          });
          save();
          open('link');
        }),
        status,
      );
      root.append(section);
    }
    for (const [index, a] of [...board.aliases.entries()].reverse()) {
      if (person && person !== a.person) continue;
      const entry = el('article', null, 'v-entry');
      entry.append(el('b', '仮名　' + a.title), el('p', a.memo));
      if (a.source) entry.append(lines(record(a.source)));
      if (!person) {
        entry.append(
          selectField(
            'この人かもしれない',
            [['', '保留'], ...people.map((p) => [p.id, p.name])],
            a.person,
            (v) => {
              a.person = v;
              save();
              open('link');
            },
          ),
        );
        const actions = el('div', null, 'v-actions');
        if (a.person) actions.append(button('人物の記録を開く', () => profile(a.person)));
        actions.append(
          button('仮名を削除', () => {
            if (confirm('この仮名と付記したメモを削除しますか？')) {
              board.aliases.splice(index, 1);
              save();
              open('link');
            }
          }),
        );
        entry.append(actions);
      } else entry.append(button('関連とメモへ', () => open('link')));
      root.append(entry);
    }
  }
  function links(root) {
    aliases(root);
    root.append(
      el(
        'p',
        '証拠・証言から二件を「比較に追加」し、「比較 2/2」を開くと、根拠を選んで結びつけられる。',
        'section-note',
      ),
    );
    root.append(el('h3', '自分の関連　' + board.links.length + '件'));
    for (const [index, l] of [...board.links.entries()].reverse()) {
      const pair = el('div', null, 'v-pair');
      const center = el('div', null, 'v-relation');
      center.append(
        el('b', l.type),
        el('p', l.memo),
        button('関連を外す', () => {
          if (!confirm('この関連を外しますか？　元の記録は残ります。')) return;
          board.links.splice(index, 1);
          save();
          open('link');
        }),
      );
      if (l.person) center.append(button(name(l.person), () => profile(l.person)));
      if (l.incident) center.append(button(label(l.incident), () => showReports(l.incident)));
      for (const [id, part] of [
        [l.a, l.from],
        [l.b, l.to],
      ]) {
        const r = record(id);
        pair.append(lines({ ...r, text: part || r.text }));
        if (id === l.a) pair.append(center);
      }
      root.append(pair);
    }
    root.append(el('h3', '人物と事件のメモ'));
    for (const key of new Set([board.last, ...Object.keys(board.notes)])) {
      if (!key || !board.notes[key]) continue;
      const person = key.startsWith('p');
      const entry = el('div', null, 'v-entry');
      entry.append(
        button(person ? name(key) : label(key), () => (person ? profile(key) : showReports(key))),
        el('p', board.notes[key]),
      );
      root.append(entry);
    }
    if (!Object.keys(board.notes).length)
      root.append(el('p', '名簿の「人物の記録」や事件のリポートに書いたメモがここに集まる。'));
  }
  function incidentSources(root, key) {
    for (const l of board.links.filter((l) => l.incident === key)) {
      const pair = el('div', null, 'v-pair');
      const field = (id, part) => {
        const r = record(id);
        return lines({ ...r, text: part || r.text });
      };
      pair.append(
        field(l.a, l.from),
        el('p', l.type + '　' + l.memo, 'v-relation'),
        field(l.b, l.to),
      );
      root.append(pair);
    }
  }
  return { nav, open, note, profile, composer, incidentSources };
}
