import Phaser from 'phaser';
import '@fontsource/noto-serif-jp/400.css';
import '@fontsource/noto-sans-jp/400.css';
import './style.css';
import './fourth.css';
import { portrait, attendance } from './faces.js';
import { makeDesk } from './desk.js';
import { readyStudies, stopSample } from './studies.js';
import { EditionStorage, investigationFromSave } from './edition-storage.js';
import { DEFAULT_EDITION, editions } from './data/editions.js';
import { itemOptions, itemText } from './item-names.js';
import { icon } from './icons.js';
import { mapControls, showHistory, showText } from './field.js';
import { ArchiveScene, sceneImage } from './scene.js';
import { ArchiveAudio } from './audio.js';
import { audioAssets } from './audio-assets.js';
import { replaySounds, outdoorNodes } from './data/media.js';
import { nodes, people, causes, markers } from './data/game.js';

const $ = (id) => document.getElementById(id);
for (const b of document.querySelectorAll('[data-icon]')) b.prepend(icon(b.dataset.icon));
const editionStorage = new EditionStorage({
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
});
let engine = editionStorage.engine;
const audio = new ArchiveAudio(audioAssets);
const book = $('book'),
  replay = $('replay');
let scene,
  mode = 'explore',
  activeReplay = null,
  toastTimer,
  muted = true,
  restoreWarning = editionStorage.warning;
const name = (id) => people.find((p) => p.id === id)?.name || 'なし（事故）';
const label = (id) => engine.cases.get(id)?.label || '共通資料';
function el(tag, text, className) {
  const e = document.createElement(tag);
  if (text != null) e.textContent = text;
  if (className) e.className = className;
  return e;
}
function button(text, handler, className = '') {
  const b = el('button', text, className);
  b.addEventListener('click', handler);
  return b;
}
function sixth() {
  return engine.data.edition === 6;
}
function longForm() {
  return engine.data.edition >= 5;
}
function hasDesk() {
  return engine.data.edition >= 4;
}
function workspace() {
  return makeDesk({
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
    travelTo(id) {
      book.close();
      travel(id, true);
    },
  });
}
function save() {
  const saved = editionStorage.save();
  $('save-status').classList.toggle('warning', !saved);
  if (saved) {
    $('save-status').textContent = '調査を保存しました';
  } else {
    $('save-status').textContent = editionStorage.warning;
  }
}
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 4500);
}
function sound(type = 'ui-confirm') {
  audio.play(type);
}
function syncAudio() {
  const section = book.open ? $('book-title').textContent : '';
  audio.setContext({
    music: activeReplay
      ? 'reconstruction'
      : section === '最終出席簿'
        ? 'final-attendance'
        : ['証拠と証言', '死亡リポート'].includes(section)
          ? 'deduction'
          : 'investigation',
    ambience:
      activeReplay || section === '最終出席簿'
        ? null
        : outdoorNodes.has(engine.state.node)
          ? 'island-wind'
          : 'empty-school',
  });
}
function run(fn) {
  try {
    fn();
  } catch (e) {
    toast(e.message);
  }
}
function unlockedMessage(ids) {
  return ids.length
    ? '\n輪郭が現れた場所：' + ids.map((id) => engine.nodes.get(id).name).join('、')
    : '';
}
const map = mapControls(drawMap);
function render(message, title = '調査記録') {
  const s = engine.state,
    n = engine.nodes.get(s.node);
  const mapping = mode === 'map';
  $('app').classList.toggle('mode-map', mapping);
  $('edition-label').textContent = editionStorage.edition.label;
  $('confirmed-count').textContent = String(s.confirmed.length).padStart(2, '0');
  $('record-count').textContent = String(s.records.length).padStart(2, '0');
  $('area-label').textContent = mapping ? '現在地　／　' + n.area : n.area;
  $('location-name').textContent = n.name;
  $('location-meta').textContent =
    '解放 ' + s.unlocked.length + ' 地点　発見 ' + s.found.length + ' 件';
  $('scene-label').textContent = String(nodes.findIndex((p) => p.id === n.id) + 1).padStart(2, '0');
  $('stage').setAttribute(
    'aria-label',
    mapping ? '学園の地図。地点一覧からも選択できる。' : n.name + 'の情景。' + n.description,
  );
  $('explore-tab').setAttribute('aria-pressed', String(!mapping));
  $('map-tab').setAttribute('aria-pressed', String(mapping));
  if (mapping) {
    map.reset(knownPlaces());
    drawMap();
  } else {
    showText(s, n.name, message ? title : '現場の様子', message || n.description);
    scene?.show(s);
    renderCommands(n);
  }
  syncAudio();
}
function travel(id, jump = false) {
  run(() => {
    engine.travel(id, { jump });
    mode = 'explore';
    sound('footsteps');
    save();
    render();
    window.scrollTo(0, 0);
  });
}
function markerAction(id) {
  run(() => {
    const m = engine.markers.get(id),
      seen = engine.state.seenMarkers.includes(id),
      c = engine.discover(id);
    save();
    if (seen) {
      startReplay(c.id);
      return;
    }
    if (longForm()) {
      render(
        c.discoveryAt
          ? c.chapter +
              '。' +
              c.discoveryAt +
              ' に発見が伝えられたときの様子を「再現する」で確かめよう。'
          : '二人を見つけて知らせる生徒はもういない。「再現する」で、この席から最後の数分をたどろう。',
      );
      sound();
      return;
    }
    render(
      '白い人型を確かめた。' +
        c.label +
        '。\nこの場所に焼き付いた、事件が知られた瞬間を再現できる。',
    );
    sound();
  });
}
function group(text) {
  $('commands').append(el('h3', text, 'command-group'));
}
function command(title, detail, fn, cls = '', symbol = '') {
  const b = button('', fn, 'command ' + cls);
  if (symbol) b.append(icon(symbol));
  b.append(el('span', title));
  if (detail) b.append(el('small', detail));
  b.setAttribute('aria-label', [title, detail].filter(Boolean).join(' '));
  $('commands').append(b);
  return b;
}
function knownPlaces() {
  return engine.data.nodes.filter((n) => engine.state.unlocked.includes(n.id));
}
function drawMap() {
  if (mode !== 'map') return;
  const s = engine.state,
    here = engine.nodes.get(s.node),
    places = knownPlaces();
  const options = map.filter(places, s);
  const unseen = places.filter((n) => !s.visited.includes(n.id)).length;
  $('map-count').textContent =
    '解放 ' + places.length + ' / ' + nodes.length + '　未訪問 ' + unseen;
  scene?.show(s, 'map', options);
  const root = $('commands');
  root.replaceChildren();
  root.scrollTop = 0;
  if (!options.visible.length) root.append(el('p', '条件に合う地点がない。', 'empty'));
  const nearby = options.visible.filter((n) => here.exits.includes(n.id));
  const other = options.visible.filter((n) => !here.exits.includes(n.id));
  function list(label, items) {
    if (!items.length) return;
    group(label);
    for (const n of items)
      command(
        n.name,
        s.visited.includes(n.id) ? '訪問済' : '未訪問',
        () => travel(n.id, true),
        'move',
        'go',
      );
  }
  list('ここから続く通路', nearby);
  for (const area of new Set(other.map((n) => n.area)))
    list(
      area,
      other.filter((n) => n.area === area),
    );
}
function renderCommands(n) {
  const root = $('commands'),
    s = engine.state;
  const ms = markers.filter((m) => m.node === n.id);
  const focusKey = root.contains(document.activeElement)
    ? document.activeElement.dataset.key
    : null;
  const scroll = root.scrollTop;
  root.replaceChildren();
  if (ms.length) {
    group(ms.every((m) => s.seenMarkers.includes(m.id)) ? '発見の再現' : '発見の痕跡');
    for (const m of ms) {
      const seen = s.seenMarkers.includes(m.id);
      const action = seen ? '再現する' : '人型を調べる';
      const b = command(
        label(m.caseId),
        seen ? '再現する' : '調べる',
        () => markerAction(m.id),
        'marker',
        seen ? 'play' : 'search',
      );
      b.setAttribute('aria-label', action + '：' + label(m.caseId));
      b.dataset.key = m.id;
    }
  }
  const evidence = engine.availableEvidence();
  if (evidence.length) group('調べる');
  for (const r of evidence) {
    const got = s.records.includes(r.id);
    const b = command(
      r.title,
      got ? '確認済' : '未調査',
      () =>
        run(() => {
          const result = engine.collect(r.id);
          sound(got ? 'ui-confirm' : 'evidence-record');
          save();
          render(itemText(r.text) + unlockedMessage(result.unlocked), r.title);
          if (result.unlocked.length) toast(result.unlocked.length + ' 地点の輪郭が現れた。');
        }),
      got ? 'clue obtained' : 'clue',
    );
    b.dataset.key = r.id;
  }
  if (hasDesk()) {
    for (const study of readyStudies(s)) {
      if (study.requires.some((id) => engine.records.get(id).node === n.id))
        command(
          '検証する　' + study.title,
          '観測図',
          () => workspace().open('study', study.title),
          'v-tool',
          'search',
        );
    }
    if (s.records.length)
      command('推理手帳を開く', '検証・再訪', () => workspace().open('study'), 'v-tool', 'book');
  }
  if (!ms.length && !evidence.length)
    root.append(el('p', 'この場所に新しい痕跡は見つからない。', 'empty'));
  const open = n.exits.filter((id) => s.unlocked.includes(id));
  if (open.length) {
    const toggle = button(
      '移動先を選ぶ',
      () => {
        const expanded = toggle.getAttribute('aria-expanded') === 'true';
        toggle.setAttribute('aria-expanded', String(!expanded));
        if (!expanded) toggle.scrollIntoView({ block: 'center' });
      },
      'move-toggle',
    );
    toggle.prepend(icon('go'));
    toggle.setAttribute('aria-expanded', 'false');
    root.append(toggle);
  }
  group('移動');
  for (const id of open) command(engine.nodes.get(id).name, '', () => travel(id), 'move', 'go');
  if (open.length < n.exits.length)
    root.append(el('p', '未解放の通路　' + (n.exits.length - open.length), 'locked'));
  const cases = [...new Set(ms.filter((m) => s.found.includes(m.caseId)).map((m) => m.caseId))];
  for (const id of cases) {
    command(
      cases.length === 1 ? 'この現場のリポートを開く' : label(id) + 'のリポート',
      '',
      () => showReports(id),
      'report-link',
      'report',
    );
  }
  const focus =
    focusKey && [...root.querySelectorAll('[data-key]')].find((b) => b.dataset.key === focusKey);
  root.scrollTop = focus ? scroll : 0;
  if (focus) focus.focus({ preventScroll: true });
}
$('history').addEventListener('click', () => {
  const root = openBook('調査履歴', 'この版での直近100件');
  root.className = 'history';
  showHistory(root, engine.state);
});
$('enlarge').addEventListener('click', () => {
  $('zoom-art').src = sceneImage(engine.state.node);
  $('zoom-art').alt = engine.nodes.get(engine.state.node).name;
  $('zoom').showModal();
});
$('close-zoom').addEventListener('click', () => $('zoom').close());
function startReplay(id) {
  if (!engine.canReplay(id)) return;
  const c = engine.cases.get(id);
  activeReplay = { id, line: 0, reading: false };
  replay.classList.toggle('edition-five', longForm());
  $('read-scene').hidden = !longForm();
  displayReadingMode(false);
  $('replay-art').src = sceneImage(engine.state.node);
  $('replay-title').textContent = engine.nodes.get(c.node).name + '　／　' + (c.chapter || c.label);
  audio.stopEffects();
  sound('replay-enter');
  syncAudio();
  showReplayLine();
  if (!replay.open) replay.showModal();
  $('next-line').focus();
}
function displayReadingMode(reading) {
  activeReplay.reading = reading;
  const panel = $('scene-prose');
  panel.hidden = !reading;
  panel.replaceChildren();
  replay.classList.toggle('reading', reading);
  $('read-scene').textContent = reading ? '一行ずつ読む' : '全文を読む';
  $('previous-line').hidden = reading;
  if (!reading) return;
  const c = engine.cases.get(activeReplay.id);
  panel.append(
    el(
      'h3',
      c.discoveryAt
        ? (sixth() ? '発見の連絡　' : '') + c.discoveryAt + '　' + c.label
        : '全員の死後　' + c.label,
    ),
  );
  for (const line of c.lines) {
    const p = el('p');
    if (line.speaker) p.append(el('strong', name(line.speaker) + '　'));
    p.append(itemText(line.text));
    panel.append(p);
  }
  for (const id of c.supplements) {
    const r = engine.records.get(id);
    panel.append(
      el('h3', [r.source, name(r.speaker), r.spokenAt].filter(Boolean).join('　')),
      el('p', r.text),
    );
  }
  panel.scrollTop = 0;
  panel.focus();
  $('replay-page').textContent = '全文';
  $('next-line').textContent = '再現を終える →';
}
$('read-scene').addEventListener('click', () => {
  audio.stopEffects();
  displayReadingMode(!activeReplay.reading);
  if (!activeReplay.reading) showReplayLine();
});
function showReplayLine() {
  const c = engine.cases.get(activeReplay.id),
    l = c.lines[activeReplay.line];
  replay.querySelector('.class-photo')?.remove();
  if (hasDesk() && l.speaker) replay.querySelector('.replay-line').prepend(portrait(l.speaker));
  const cue = hasDesk() ? l.cue : replaySounds[`${c.id}:${activeReplay.line}`];
  if (!l.speaker && cue) sound(cue);
  $('replay-speaker').textContent = l.speaker
    ? name(l.speaker) + (sixth() ? '　' + people.find((p) => p.id === l.speaker).role : '')
    : longForm()
      ? c.chapter
      : '現場の音と痕跡';
  $('replay-context').textContent = l.spokenAt
    ? '発見前の会話　' + l.spokenAt
    : sixth()
      ? c.discoveryAt
        ? '発見の連絡　' + c.discoveryAt
        : '全員の死後'
      : l.speaker
        ? '発言時刻　' + (c.discoveryAt || '不明')
        : longForm()
          ? c.discoveryAt || '全員の死後'
          : '客観描写';
  $('previous-line').disabled = activeReplay.line === 0;
  $('replay-text').textContent = itemText(l.text);
  replay.querySelector('.replay-line').scrollTop = 0;
  $('replay-page').textContent = `${activeReplay.line + 1} / ${c.lines.length}`;
  $('next-line').textContent =
    activeReplay.line === c.lines.length - 1 ? '再現を終える →' : '次へ →';
}
$('previous-line').addEventListener('click', () => {
  if (!activeReplay?.line) return;
  activeReplay.line--;
  audio.stopEffects();
  showReplayLine();
});
$('next-line').addEventListener('click', () =>
  run(() => {
    if (!activeReplay) return;
    const c = engine.cases.get(activeReplay.id);
    if (!activeReplay.reading && activeReplay.line < c.lines.length - 1) {
      activeReplay.line++;
      audio.stopEffects();
      showReplayLine();
      return;
    }
    const result = engine.finishReplay(c.id);
    audio.stopEffects();
    sound(result.added.length ? 'testimony-record' : 'replay-exit');
    activeReplay = null;
    replay.close();
    save();
    render(
      `再現を終えた。${result.added.length ? `${result.added.length} 件の証言を手帳へ記録した。` : 'この現場の記録を確かめた。'}\n新たに調べられる痕跡がないか、周囲を確かめよう。${unlockedMessage(result.unlocked)}`,
    );
    if (result.added.length || result.unlocked.length)
      toast(
        `証言 ${result.added.length} 件を記録${result.unlocked.length ? ` ／ ${result.unlocked.length} 地点を解放` : ''}`,
      );
  }),
);
$('stop-replay').addEventListener('click', () => {
  activeReplay = null;
  audio.stopEffects();
  sound('replay-exit');
  replay.close();
  syncAudio();
});
replay.addEventListener('cancel', () => {
  activeReplay = null;
  audio.stopEffects();
  sound('replay-exit');
  syncAudio();
});
// The sticky toolbar must follow the actual heading, including wrapped
// Japanese titles, web fonts loaded after opening and changes of orientation.
const bookHead = book.querySelector('.book-head');
new ResizeObserver(() => {
  book.style.setProperty('--heading-height', `${bookHead.offsetHeight}px`);
}).observe(bookHead);

function openBook(title, kicker = 'INVESTIGATION ARCHIVE') {
  stopSample();
  $('book-title').textContent = title;
  $('book-kicker').textContent = kicker;
  $('book-content').replaceChildren();
  $('book-content').className = '';
  book.classList.toggle(
    'paper',
    [
      '証拠と証言',
      '死亡リポート',
      '四十人の生徒名簿',
      '調査履歴',
      '現場を検証',
      '時系列',
      '品物を追う',
      '関連とメモ',
      '生徒の記録',
    ].includes(title),
  );
  book.scrollTop = 0;
  if (!book.open) {
    book.showModal();
    sound('notebook-open');
  }
  syncAudio();
  return $('book-content');
}
$('close-book').addEventListener('click', () => book.close());
book.addEventListener('close', () => {
  stopSample();
  sound('ui-back');
  syncAudio();
});
function selectField(text, values, value, onChange) {
  const l = el('label', text);
  const select = el('select');
  for (const [v, t] of values) {
    const o = el('option', t);
    o.value = v;
    select.append(o);
  }
  select.value = value || '';
  select.addEventListener('change', () => {
    sound('ui-confirm');
    onChange(select.value);
  });
  l.append(select);
  return l;
}
// Filters and the two reference cards belong to this investigation only.
// Switching editions, importing or starting over must not expose another save.
const desks = new WeakMap();
function journalDesk() {
  if (!desks.has(engine.state)) desks.set(engine.state, { pins: [], filters: {} });
  return desks.get(engine.state);
}
function visibleRecord(r) {
  const related = r.cases.filter((id) => engine.state.found.includes(id));
  const title =
    r.kind === 'testimony'
      ? `${name(r.speaker)}　${sixth() ? (r.title === '発見現場での発言' ? '発見の連絡' : r.title === '発見前の会話' ? '発見前の会話' : '記録時刻') : '発言時刻'} ${r.spokenAt || '時刻不明'}`
      : r.title;
  const source = [
    engine.nodes.get(r.node).name,
    r.source || '現場の調査',
    ...related.map(label).filter((title) => !r.source?.includes(title)),
  ].join(' ／ ');
  return { id: r.id, kind: r.kind, title, source, text: itemText(r.text) };
}
function recordCard(record) {
  const card = el('article', null, 'record-card');
  card.append(
    el('span', record.kind === 'evidence' ? '証拠' : '証言', `record-type ${record.kind}`),
    el('h3', record.title),
    el('p', record.text),
    el('p', record.source, 'source'),
  );
  return card;
}
function references() {
  const acquired = new Map(engine.getRecords().map((r) => [r.id, r]));
  return journalDesk()
    .pins.filter((id) => acquired.has(id))
    .map((id) => visibleRecord(acquired.get(id)));
}
function showJournal(initial, returnCase = null) {
  const desk = journalDesk();
  if (initial) desk.filters = { ...initial };
  const filters = desk.filters;
  const root = openBook('証拠と証言');
  const search = el('input');
  search.type = 'search';
  search.placeholder = '本文・氏名・時刻・場所を検索';
  search.setAttribute('aria-label', '取得済みの記録を検索');
  search.value = filters.query || '';
  const controls = el('div', null, 'filters journal-filters');
  const searchBar = el('div', null, 'journal-search');
  const clear = button('条件を解除', () => {
    showJournal({}, returnCase);
    root.querySelector('input').focus();
  });
  searchBar.append(search, clear);
  const stats = el('p', null, 'journal-count');
  stats.setAttribute('role', 'status');
  const grid = el('div', null, 'archive-cards');
  const tools = el('div', null, 'journal-tools');
  let comparing = false;
  const compare = button('', () => {
    comparing = !comparing;
    renderList();
    book.scrollTop = 0;
  });
  const top = button('検索へ ↑', () => {
    book.scrollTop = 0;
    search.focus({ preventScroll: true });
  });
  tools.append(stats, top, compare);
  if (returnCase !== null) {
    const back = button('リポートに戻る', () => {
      showReports(returnCase);
      book.scrollTop = 0;
      root.querySelector('.report-card h3').focus({ preventScroll: true });
    });
    tools.append(back);
  }
  const note = el(
    'p',
    sixth()
      ? '記録を二件まで選んで比較できます。「発見の連絡」は死が知られた時刻です。発見前の会話や手紙には、時刻が分かるものだけその時刻を添えました。'
      : '調べた記録を2件まで選び、事件をまたいで比較できます。発言時刻と、話している出来事の時刻は異なる場合があります。',
    'section-note',
  );
  if (hasDesk()) root.append(workspace().nav('journal'));
  const connect = el('div');
  root.append(searchBar, controls, note, tools, connect, grid);
  function refine(key, value) {
    filters[key] = value;
    renderList();
  }
  search.addEventListener('input', () => refine('query', search.value));
  controls.append(
    selectField(
      '種類',
      [
        ['', 'すべて'],
        ['evidence', '証拠'],
        ['testimony', '証言'],
      ],
      filters.kind,
      (v) => refine('kind', v),
    ),
    selectField(
      '事件',
      [['', 'すべての事件'], ...engine.state.found.map((id) => [id, label(id)])],
      filters.caseId,
      (v) => refine('caseId', v),
    ),
    selectField(
      '発言者',
      [['', 'すべての人物'], ...people.map((p) => [p.id, p.name])],
      filters.speaker,
      (v) => refine('speaker', v),
    ),
    selectField(
      '表示順',
      [
        ['case', '事件ごと'],
        ['person', sixth() ? '人物・記録時刻順' : '人物・発言時刻順'],
        ['time', sixth() ? '記録時刻順' : '発言時刻順'],
      ],
      filters.order || 'case',
      (v) => refine('order', v),
    ),
  );
  const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  function filteredRecords() {
    const terms = (filters.query || '').trim().split(/\s+/).map(normalize);
    const list = engine.getRecords(filters);
    if (!filters.speaker && filters.order !== 'time') {
      // getRecords is already ordered by speaking time, preserved by stable sort.
      const found = (r) => r.cases.find((id) => engine.state.found.includes(id)) || '';
      if (filters.order === 'person') {
        list.sort((a, b) => (a.speaker || 'zzz').localeCompare(b.speaker || 'zzz'));
      } else {
        list.sort((a, b) => found(a).localeCompare(found(b)) || a.kind.localeCompare(b.kind));
      }
    }
    return list.map(visibleRecord).filter((record) => {
      const fields = [record.title, record.text, record.source].map(normalize);
      return terms.every((term) => fields.some((value) => value.includes(term)));
    });
  }
  function syncPins() {
    compare.disabled = !desk.pins.length;
    compare.textContent = comparing ? '一覧に戻る' : `比較 ${desk.pins.length}/2`;
    compare.setAttribute('aria-pressed', String(comparing));
    for (const control of grid.querySelectorAll('[data-pin]')) {
      const pinned = desk.pins.includes(control.dataset.pin);
      control.textContent = pinned ? '比較から外す' : '比較に追加';
      control.setAttribute('aria-pressed', String(pinned));
      control.disabled = !pinned && desk.pins.length >= 2;
    }
  }
  function renderList() {
    searchBar.hidden = controls.hidden = top.hidden = comparing;
    note.hidden = comparing;
    grid.replaceChildren();
    connect.replaceChildren();
    const list = comparing ? references() : filteredRecords();
    if (hasDesk() && comparing && list.length === 2) connect.append(workspace().composer(list));
    stats.textContent = comparing
      ? `比較中 ${list.length}件`
      : `${list.length} / ${engine.state.records.length}件`;
    if (!list.length)
      grid.append(
        el(
          'p',
          engine.state.records.length
            ? '該当する記録がありません。検索条件を変えてください。'
            : 'まだ記録がありません。正門の調査資料を調べてください。',
          'empty',
        ),
      );
    for (const record of list) {
      const card = recordCard(record);
      const toggle = button('', () => {
        const index = desk.pins.indexOf(record.id);
        if (index !== -1) desk.pins.splice(index, 1);
        else if (desk.pins.length < 2) desk.pins.push(record.id);
        if (comparing) {
          comparing = Boolean(desk.pins.length);
          renderList();
          (comparing ? compare : search).focus();
        } else syncPins();
      });
      toggle.dataset.pin = record.id;
      card.append(toggle);
      grid.append(card);
    }
    syncPins();
  }
  renderList();
  book.scrollTop = 0;
}
function notebook() {
  const notes = el('textarea');
  notes.value = engine.state.notes;
  notes.maxLength = 50000;
  notes.setAttribute('aria-label', '調査メモ');
  notes.placeholder = '気になった人物、矛盾、確かめたい場所…';
  notes.addEventListener('input', () => {
    engine.state.notes = notes.value;
    save();
  });
  return notes;
}
function comparison(pinned, caseId) {
  const pane = el('aside', null, 'report-references');
  const heading = el('div', null, 'reference-head');
  heading.append(el('h3', '比較中の記録'), el('span', pinned.length + ' / 2'));
  const choose = button(
    pinned.length ? '資料を選び直す' : '資料を選ぶ',
    () => showJournal({}, caseId),
    'choose',
  );
  const toggle = button(
    '閉じる',
    () => setOpen(!pane.classList.contains('expanded')),
    'drawer-toggle',
  );
  function setOpen(open) {
    pane.classList.toggle('expanded', open);
    toggle.textContent = open ? '閉じる ↓' : '資料を開く ↑';
    toggle.setAttribute('aria-expanded', String(open));
  }
  heading.append(toggle);
  pane.append(heading);
  const stack = el('div', null, 'reference-stack');
  const cards = pinned.map(recordCard);
  let index = 0;
  if (!cards.length)
    stack.append(
      el('p', '証拠・証言から２件まで選べる。比較するときは「比較に追加」を押す。', 'empty'),
    );
  stack.append(...cards);
  stack.setAttribute('aria-live', 'polite');
  const controls = el('div', null, 'reference-controls');
  controls.append(choose);
  if (cards.length > 1) {
    const flip = button(
      '次の記録 →',
      () => {
        index = 1 - index;
        flip.textContent = index ? '← 前の記録' : '次の記録 →';
        cards.forEach((card, i) => card.classList.toggle('current', index === i));
        stack.scrollTop = 0;
      },
      'flip',
    );
    controls.append(flip);
  }
  cards[0]?.classList.add('current');
  pane.append(stack, controls);
  setOpen(Boolean(pinned.length));
  return pane;
}
function showReports(onlyId = '', fresh = []) {
  const root = openBook('死亡リポート', 'REPORT');
  const focused = Boolean(onlyId && onlyId !== 'pending');
  const pinned = references();
  const list = engine.state.found.filter(
    (id) =>
      !onlyId || (onlyId === 'pending' ? !engine.state.confirmed.includes(id) : id === onlyId),
  );
  const single = focused || list.length === 1;
  const spread = single || pinned.length > 0;
  const actions = el('div', null, 'report-actions');
  const result = el('p', '仮説は自動保存。正しい３件をまとめて確定し、最後の１件は単独で照合。');
  result.id = 'report-result';
  result.setAttribute('aria-live', 'polite');
  actions.append(
    result,
    button('リポートを照合する', () => checkReports(onlyId), 'primary'),
  );
  const toolbar = el('div', null, 'report-toolbar');
  toolbar.append(
    button(onlyId ? '全事件を表示' : '未確定だけ表示', () => showReports(onlyId ? '' : 'pending')),
  );
  if (list.length > 1) toolbar.append(el('span', list.length + ' 件'));
  if (focused && engine.state.found.length > 1)
    toolbar.prepend(
      selectField(
        '事件を切り替える',
        engine.state.found.map((id) => [id, label(id)]),
        onlyId,
        showReports,
      ),
    );
  root.className = 'reports';
  if (engine.state.confirmed.length === 40) {
    const banner = el('div', null, 'end-banner');
    banner.append(el('p', '四十人の記録が確定した。'), button('最終出席簿を閉じる', showEnding));
    root.append(banner);
  }
  if (!list.length) {
    root.append(
      toolbar,
      el(
        'p',
        engine.state.found.length
          ? '未確定の事件はない。'
          : 'まだ記入できる事件がない。人型を調べて事件を記録しよう。',
        'empty',
      ),
    );
    return;
  }
  const desk = el('div', null, spread ? 'spread' : 'all-reports');
  const page = el('section', null, 'report-page');
  const grid = el('div', null, 'report-grid');
  if (spread) desk.append(comparison(pinned, single ? list[0] : onlyId));
  if (engine.state.found.length > 1) page.append(toolbar);
  page.append(grid);
  desk.append(page);
  root.append(desk);
  for (const id of list) {
    const c = engine.cases.get(id),
      confirmed = engine.state.confirmed.includes(id),
      report = engine.state.reports[id] || {};
    const card = el('article', null, `report-card ${confirmed ? 'confirmed' : ''}`);
    card.dataset.case = id;
    if (fresh.includes(id)) card.classList.add('just-confirmed');
    card.append(el('span', confirmed ? '確定' : '未確定', 'stamp'));
    card.append(
      el('span', `記録 ${id.slice(-2)} ／ ${engine.nodes.get(c.node).name}`, 'eyebrow'),
      el('h3', c.label),
    );
    card.querySelector('h3').tabIndex = -1;
    const fields = el('div', null, 'fields');
    const types = [
      ['victim', '被害者', people.map((p) => [p.id, p.name])],
      ['cause', '死因', causes.map((x) => [x, x])],
      ['weapon', '凶器・設備', itemOptions],
      ['killer', '加害者', [...people.map((p) => [p.id, p.name]), ['none', 'なし（事故）']]],
    ];
    for (const [key, title, values] of types) {
      const field = el('div', null, 'field');
      const l = selectField(title, [['', '未記入'], ...values], report[key], (v) =>
        run(() => {
          engine.setReport(id, { [key]: v });
          save();
          checkReports(onlyId, true);
        }),
      );
      const sel = l.querySelector('select');
      sel.disabled = confirmed;
      sel.dataset.field = key;
      sel.setAttribute('aria-label', `${c.label}：${title}`);
      field.append(l);
      fields.append(field);
    }
    card.append(
      fields,
      button('この事件の証拠・証言', () => showJournal({ caseId: id }, id), 'crosslink'),
    );
    if (!single) card.append(button('見開きで記入', () => showReports(id), 'crosslink'));
    grid.append(card);
  }
  if (single) {
    const note = el('label', '推理メモ（この版の全事件で共有）', 'report-note');
    note.append(notebook());
    if (hasDesk()) {
      workspace().incidentSources(page, list[0]);
      page.append(workspace().note(list[0], 'この事件のメモ'));
    }
    page.append(note);
  }
  page.append(actions);
  if (fresh.length) grid.querySelector('.just-confirmed')?.scrollIntoView({ block: 'nearest' });
}
function checkReports(onlyId = '', automatic = false) {
  const result = engine.checkReports();
  save();
  if (result.confirmed.length) {
    sound(result.complete ? 'all-confirmed' : 'report-confirm');
    render(`${result.confirmed.length} 件のリポートが確定した。`);
    showReports(onlyId === 'pending' ? '' : onlyId, result.confirmed);
    $('report-result').textContent = `${result.confirmed.length} 件が確定した。`;
    toast(`${result.confirmed.length} 件の記録が確定した。`);
    if (result.complete) showEnding();
  } else if (!automatic)
    $('report-result').textContent = '新たに確定した記録はない。調査を続けよう。';
}
function showPeople() {
  const root = openBook('四十人の生徒名簿', 'CLASS REGISTER');
  root.append(
    el(
      'p',
      '開幕の点呼に残された氏名と活動。武器の所持者は受渡しによって変わる。名札や衣装だけで身元を決めないように。',
      'section-note',
    ),
  );
  if (hasDesk()) root.append(button('仮名を残す・名簿に結ぶ', () => workspace().open('link')));
  const grid = el('div', null, 'roster');
  for (const p of people) {
    const card = el('article', null, 'person');
    if (hasDesk()) {
      const open = button('', () => workspace().profile(p.id), 'v-portrait');
      open.append(portrait(p.id));
      card.append(open);
    }
    card.append(
      el('span', `出席番号 ${p.id.slice(1)}`),
      el('h3', p.name),
      el('p', p.role),
      button(
        '証言を見る',
        () => showJournal({ kind: 'testimony', caseId: '', speaker: p.id }),
        'crosslink',
      ),
    );
    if (hasDesk()) card.append(button('人物の記録', () => workspace().profile(p.id), 'crosslink'));
    grid.append(card);
  }
  root.append(grid);
}
function showSettings() {
  const root = openBook('オプション・手引き・保存');
  root.className = 'guide';
  root.append(
    el('h3', 'シナリオの版'),
    selectField(
      'プレイする版',
      Object.values(editions).map((edition) => [String(edition.id), edition.label]),
      String(editionStorage.edition.id),
      (value) => switchEdition(Number(value)),
    ),
    el(
      'p',
      `初期設定は${editions[DEFAULT_EDITION].label}です。選んだ版は次回も開きます。進行・リポート・メモは版ごとに保存されます。`,
    ),
  );
  if (!engine.state.started) root.append(button('導入に戻る', showIntro));
  const sections = [
    [
      '残された空間',
      'ここには時間の流れがない。以前と以後の事実が同じ場所に残る。痕跡が並んで見えても、同時に起きたとは限らない。',
    ],
    [
      '調べる・再現する',
      '人型を調べると、その事件をリポートへ記入できる。再現を最後まで読むと証言を取得する。再現後に調査できる証拠もある。',
    ],
    [
      '移動する',
      '通路のコマンドは接続された解放済みの場所へ移動する。地図からは、解放済みなら未訪問でも移動できる。新しい場所の手掛かりは証拠と証言に残る。',
    ],
    [
      '操作',
      'ボタン・選択欄をクリック、またはタップ。Tabで項目を移動し、Enterで決定する。手帳と再現はEscapeでも閉じられる。音は右上で切り替える。絵の下で長い文章を送れる。履歴からはこの版で直近に読んだ調査文を開ける。',
    ],
    [
      '比較と記入',
      '調査手帳で資料を２件まで比較に追加できる。各事件のリポートを開くと、選んだ資料の隣で仮説を書ける。スマホでは「資料を開く」で呼び出し、「次の記録」で切り替える。推理メモはこの版の全事件で共有する。',
    ],
    [
      'リポート',
      '同じ種類の品は印で見分ける。持ち主が替わっても、品に付いた印は変わらない。事故の加害者と凶器には「なし」を選ぶ。三件そろうまでは部分的な正誤は示されない。未確定の間は何度でも書き直せる。',
    ],
  ];
  if (hasDesk())
    sections.push([
      longForm() ? '第' + engine.data.edition + '版の推理手帳' : '第四版の推理手帳',
      '「証拠・証言」から、検証・時系列・品物・関連を開けます。二つの資料を比較して根拠を保存するか、名簿やリポートの個別メモを使ってください。「現場を検証」の末尾から調べ残した地点へ移動できます。',
    ]);
  for (const [h, p] of sections) root.append(el('h3', h), el('p', p));
  root.append(el('h3', '自分のメモ'));
  root.append(notebook());
  const actions = el('div', null, 'actions');
  actions.append(
    button('セーブを書き出す', () => {
      const url = URL.createObjectURL(
        new Blob([engine.exportSave()], { type: 'application/json' }),
      );
      const a = document.createElement('a');
      a.href = url;
      a.download = `hakusho-investigation-v${editionStorage.edition.id}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }),
    button('セーブを読み込む', () => input.click()),
  );
  const input = el('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.hidden = true;
  input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    if (f.size > 2_000_000) {
      toast('セーブファイルが大きすぎます。');
      return;
    }
    try {
      const raw = await f.text();
      const candidate = investigationFromSave(raw);
      const target = editions[candidate.data.edition];
      if (
        !window.confirm(
          `${target.label}の調査を、選んだセーブに置き換えますか？ ほかの版の調査は残ります。`,
        )
      )
        return;
      editionStorage.activate(candidate);
      engine = editionStorage.engine;
      restoreWarning = '';
      mode = 'explore';
      save();
      render();
      book.close();
      toast(editionStorage.warning || `${target.label}の調査記録を読み込みました。`);
    } catch (e) {
      toast(e.message);
    }
  });
  root.append(
    actions,
    input,
    el(
      'small',
      '自動保存はこの端末・このブラウザに保存されます。別の端末へ移す前に書き出してください。',
    ),
  );
  const danger = el('div', null, 'danger');
  danger.append(
    button('調査を最初からやり直す', () => {
      if (
        !window.confirm(
          `${editionStorage.edition.label}の調査を消して、正門からやり直しますか？ ほかの版の調査は残ります。`,
        )
      )
        return;
      engine.reset();
      mode = 'explore';
      save();
      render();
      book.close();
      showIntro();
    }),
  );
  root.append(danger);
}
function switchEdition(id) {
  try {
    editionStorage.select(id);
    engine = editionStorage.engine;
    restoreWarning = '';
    mode = 'explore';
    audio.stopEffects();
    render();
    if (engine.state.started) showSettings();
    else showIntro();
    if (editionStorage.warning) {
      $('save-status').textContent = editionStorage.warning;
      toast(editionStorage.warning);
    }
  } catch (error) {
    showSettings();
    toast(`版を切り替えられませんでした。${error.message}`);
  }
}
function showIntro() {
  const root = openBook('白鐘学園・最終出席簿', 'PROLOGUE / 白い輪郭');
  root.className = 'onboarding';
  root.append(el('p', editionStorage.edition.label, 'eyebrow'));
  root.append(el('p', sixth() ? '四十人目の返事' : '四十人の最期を、記録する。', 'cover-line'));
  if (hasDesk()) {
    const spread = el('div', null, 'cover-four'),
      copy = el('div'),
      photos = el('div');
    for (const [i, p] of engine.data.intro.entries())
      copy.append(
        el(
          'p',
          itemText(p),
          (sixth() ? p.startsWith('「綿貫要を撃ちました') : i === (longForm() ? 7 : 3))
            ? 'letter4'
            : '',
        ),
      );
    attendance(photos, false, el, button, engine.data.morning, engine.data.edition);
    if (longForm()) {
      root.classList.add('edition-five');
      photos.append(el('h3', '調査の進め方'));
      for (const p of engine.data.guidance) photos.append(el('p', p));
    }
    if (sixth()) {
      copy.append(
        el('h3', '正門へ'),
        el(
          'p',
          '私の目には、人の死が知られた場所に白い人型が見える。人型に触れると、誰がどうやってその死に気づいたかを見聞きできる。誰が殺したのかは、周囲の品物も調べて突き止めよう。',
        ),
      );
    }
    spread.append(copy, photos);
    root.append(spread);
    root.classList.add('fourth');
  } else for (const p of engine.data.intro) root.append(el('p', itemText(p)));
  if (restoreWarning) root.append(el('p', restoreWarning));
  const actions = hasDesk() ? el('div', null, 'v-start') : root;
  actions.append(
    button(
      '調査を始める →',
      () => {
        engine.state.started = true;
        save();
        book.close();
        render(
          longForm() ? engine.nodes.get('gate').description : '校門に残された調査資料を調べよう。',
        );
      },
      'primary',
    ),
  );
  actions.append(button('オプション・版の切替', showSettings));
  if (hasDesk()) root.append(actions);
}
function showEnding() {
  const root = openBook('最終出席簿', 'EPILOGUE / 40 RECORDS');
  root.className = 'ending';
  if (hasDesk()) {
    const copy = engine.data.ending;
    const part = el('div'),
      progress = el('div', null, 'v-actions'),
      picks = [];
    function reveal() {
      progress.remove();
      part.replaceChildren();
      const receipt = el('div', null, 'v-receipt');
      receipt.append(
        el('b', '最終報告　／　受領済'),
        el('p', '原稿　22:39　桐生 綾'),
        el('p', '予約　桐生 綾'),
        el('p', '実行　23:00　端末自動提出'),
      );
      part.append(receipt);
      for (const [i, p] of copy.entries()) {
        if (sixth() ? p.startsWith('「七瀬灯」「はい。') : i === (longForm() ? 11 : 4))
          attendance(part, true, el, button, engine.data.morning, engine.data.edition);
        part.append(el('p', p));
      }
      book.scrollTop = 0;
    }
    const prompt = el(
      'p',
      sixth()
        ? '午後十一時、船に届いた最終報告を確かめる。三つの出来事を早い順に選んでください。'
        : '灯の通報とは別に、最後の報告が届いている。三つの記録を起きた順に選ぶ。',
    );
    part.append(prompt);
    root.append(part, progress);
    const archive = el('div', null, 'v-list');
    for (const id of ['letter', 'e40b', 'e39b'])
      if (engine.state.records.includes(id))
        archive.append(recordCard(visibleRecord(engine.records.get(id))));
    part.append(archive);
    const moments = [
      '綾が原稿を書く',
      longForm() ? '綾と要が亡くなる' : '二人の光が消える',
      '端末から紙が届く',
    ];
    const times = ['22:39', '22:54', '23:00'];
    for (const n of [2, 0, 1]) {
      const b = button(moments[n], () => {
        b.disabled = true;
        picks.push(n);
        prompt.textContent = picks.map((i) => times[i] + '　' + moments[i]).join(' → ');
        if (picks.length === 3) {
          if (picks.join('') === '012') {
            sound('report-print');
            reveal();
          } else {
            prompt.textContent += '　時刻を確かめて、もう一度。';
            picks.length = 0;
            for (const opt of progress.children) opt.disabled = false;
          }
        }
      });
      progress.append(b);
    }
    progress.append(button('順序を飛ばして結末を読む', reveal));
  } else for (const p of engine.data.ending) root.append(el('p', p));
  root.append(button('記録を読み返す', () => showReports(), 'primary'));
}
$('explore-tab').addEventListener('click', () => {
  mode = 'explore';
  window.scrollTo(0, 0);
  sound();
  render();
});
$('map-tab').addEventListener('click', () => {
  mode = 'map';
  window.scrollTo(0, 0);
  sound();
  render();
});
$('journal-tab').addEventListener('click', () => showJournal());
$('reports-tab').addEventListener('click', () => showReports());
$('people-tab').addEventListener('click', showPeople);
$('settings-tab').addEventListener('click', showSettings);
$('sound-toggle').addEventListener('click', () => {
  muted = !muted;
  audio.setEnabled(!muted);
  $('sound-toggle').replaceChildren(icon(muted ? 'mute' : 'sound'));
  $('sound-toggle').title = `音：${muted ? '切' : '入'}`;
  $('sound-toggle').setAttribute('aria-pressed', !muted);
  sound();
});
const archive = new ArchiveScene(
  (s) => {
    scene = s;
    document.querySelector('.loading')?.remove();
    render();
    if (!engine.state.started) showIntro();
    else if (restoreWarning) toast(restoreWarning);
    else if (hasDesk() && engine.state.board.notes[engine.state.board.last])
      toast('前回のメモ　' + engine.state.board.notes[engine.state.board.last].slice(0, 52));
  },
  markerAction,
  (id) => travel(id, true),
);
async function boot() {
  // Canvas text does not automatically reflow when a web font arrives.
  const glyphs =
    nodes.map((n) => n.name).join('') +
    '白鐘学園残された場所解放現在地未訪問確定済再現する人型を調べる未解放訪問済白い線解放された接続場所を選んで移動発見を再現隣接地点';
  await Promise.all([
    document.fonts.load('16px "Noto Sans JP"', glyphs),
    document.fonts.load('23px "Noto Serif JP"', '白鐘学園残された場所'),
  ]);
  new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'stage',
    width: 1280,
    height: 720,
    backgroundColor: '#171717',
    scene: [archive],
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    render: { antialias: true },
    audio: { noAudio: true },
    fps: { target: 30 },
    banner: false,
  });
}
boot().catch((error) => {
  document.querySelector('.loading').textContent =
    '景色の読込みに失敗しました。ページを再読込みしてください。';
  console.error(error);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Tab') sound('ui-cursor');
});
document.addEventListener('visibilitychange', () => audio.setSuspended(document.hidden));
window.addEventListener('pageshow', () => audio.setSuspended(document.hidden));
window.addEventListener('pagehide', () => {
  audio.setSuspended(true);
  if (engine.state.started) save();
});
