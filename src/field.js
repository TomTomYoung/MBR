// Session-only entries are attached to one investigation, just like journal pins.
// Switching edition, importing a save or resetting cannot reveal another history.
const histories = new WeakMap();
const $ = (id) => document.getElementById(id);
const message = $('message');

function historyFor(state) {
  if (!histories.has(state)) histories.set(state, []);
  return histories.get(state);
}

function pageNumber() {
  return Math.round(message.scrollTop / message.clientHeight) || 0;
}
// Pad the last page to a whole number of lines. Otherwise scrolling to the end
// repeats the preceding line, and four lines can look like one page on mobile.
function fitPages() {
  if (!message.clientHeight) return;
  const body = message.firstElementChild;
  if (!body) return;
  const lineHeight = parseFloat(getComputedStyle(message).lineHeight);
  const rows = Math.round(message.clientHeight / lineHeight);
  const lines = Math.round(body.getBoundingClientRect().height / lineHeight);
  message.style.setProperty('--pad', ((rows - (lines % rows)) % rows) * lineHeight + 'px');
  updatePaging();
}
function updatePaging() {
  if (!message.clientHeight) return;
  const pages = Math.round(message.scrollHeight / message.clientHeight);
  const page = Math.min(pageNumber(), pages - 1);
  $('paging').hidden = pages <= 1;
  $('page-count').textContent = page + 1 + ' / ' + pages;
  $('prev-page').disabled = page === 0;
  $('next-page').disabled = page === pages - 1;
}
function turnPage(offset) {
  message.scrollTop = (pageNumber() + offset) * message.clientHeight;
  updatePaging();
}
$('prev-page').addEventListener('click', () => turnPage(-1));
$('next-page').addEventListener('click', () => turnPage(1));
message.addEventListener('scroll', updatePaging);
new ResizeObserver(fitPages).observe(message);
document.fonts.addEventListener('loadingdone', fitPages);

export function showText(state, location, title, text) {
  const entries = historyFor(state);
  if (entries[0]?.text !== text || entries[0]?.location !== location) {
    entries.unshift({ location, title, text });
    if (entries.length > 100) entries.pop();
  }
  $('message-label').textContent = title;
  const body = document.createElement('span');
  // Keep short scene descriptions together at Japanese sentence boundaries.
  if (title === '現場の様子') {
    for (const sentence of text.split(/(?<=。)/u)) {
      const part = document.createElement('span');
      part.textContent = sentence;
      body.append(part);
    }
  } else body.textContent = text;
  message.replaceChildren(body);
  message.scrollTop = 0;
  fitPages();
}

export function showHistory(root, state) {
  for (const { location, title, text } of historyFor(state)) {
    const entry = document.createElement('article');
    const heading = document.createElement('h3');
    heading.textContent = location + '　／　' + title;
    const body = document.createElement('p');
    body.textContent = text;
    entry.append(heading, body);
    root.append(entry);
  }
}

export function mapControls(redraw) {
  const area = $('map-area'),
    query = $('map-search'),
    unvisited = $('unvisited');
  let allRoutes = false;
  function routes(all) {
    allRoutes = all;
    $('near-routes').setAttribute('aria-pressed', String(!all));
    $('all-routes').setAttribute('aria-pressed', String(all));
  }
  $('near-routes').addEventListener('click', () => {
    routes(false);
    redraw();
  });
  $('all-routes').addEventListener('click', () => {
    routes(true);
    redraw();
  });
  for (const item of [query, area, unvisited]) item.addEventListener('input', redraw);
  const normalize = (v) => v.trim().normalize('NFKC').toLowerCase();
  return {
    reset(places) {
      query.value = '';
      unvisited.checked = false;
      area.replaceChildren(new Option('すべての区画', ''));
      for (const a of new Set(places.map((n) => n.area))) area.add(new Option(a, a));
      routes(false);
    },
    filter(places, state) {
      const term = normalize(query.value);
      const visible = places.filter(
        (n) =>
          (!area.value || area.value === n.area) &&
          (!unvisited.checked || !state.visited.includes(n.id)) &&
          normalize(n.name).includes(term),
      );
      return { allRoutes, visible, filtered: Boolean(term || area.value || unvisited.checked) };
    },
  };
}
