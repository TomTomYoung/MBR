// All labels in these plates come from inspected clues. Never derive a diagram
// from the answer key. Controls switch between observations, not world time.
const label = (x, y, t, size = 19) =>
  '<text text-anchor="middle" x="' +
  x +
  '" y="' +
  y +
  '" font-size="' +
  size +
  '">' +
  t +
  '</text>';
const box = (x, y, w, h, fill = 'none') =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" fill="' +
  fill +
  '" stroke="currentColor" stroke-width="2"/>';
const line = (path, w = 2) =>
  '<path d="' + path + '" stroke="currentColor" stroke-width="' + w + '" fill="none"/>';
const dot = (x, y, r = 6) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="currentColor"/>';
const ticks = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
function wall(p) {
  const x = p ? 328 : 232;
  return (
    box(40, 48, 480, 162) +
    box(40, 48, x - 40, 162, '#444941') +
    ticks(11, (i) => label(40 + i * 48, 33, i, 16) + line('M' + (40 + i * 48) + ' 45v14')) +
    line('M' + x + ' 48v162', 8) +
    label(x, 239, '間仕切り') +
    label(126, 94, '西室', 24) +
    label(434, 94, '東室', 24) +
    dot(280, 130) +
    label(280, 165, '指先') +
    (p ? label(126, 148, '榎本 凪') + label(434, 148, '久世 遥') : '')
  );
}
function picture(p) {
  return (
    '<g transform="' +
    (p ? '' : 'translate(560,0) scale(-1,1)') +
    '">' +
    box(58, 25, 444, 192) +
    line('M280 25V217M65 102h430M366 132h76v16h-76z', 5) +
    label(165, 164, '白 鐘', 32) +
    dot(101, 76, 12) +
    '</g>'
  );
}
function hall(p) {
  if (p === 1)
    return (
      box(120, 42, 320, 160, '#3f433f') +
      label(280, 118, '北 門 で 待 つ', 29) +
      label(280, 166, '前掛けの地図の切れ端', 15)
    );
  return (
    box(68, 38, 424, 174) +
    label(280, 29, '北門') +
    label(280, 240, '南門') +
    box(323, 58, 128, 54, '#484e4c') +
    label(387, 92, '校舎') +
    dot(165, 155, 21) +
    label(165, 199, '貯水塔') +
    line('M30 94V45l-9 18m9-18l9 18', 4) +
    label(30, 32, '北') +
    (p === 2 ? label(242, 76, '副委員長') + label(332, 192, '地理委員') : '')
  );
}
function tags(p) {
  return [150, 410]
    .map(
      (x, i) =>
        box(x - 92, 31, 184, 176, '#303332') +
        label(x, 66, i ? '夕方の搬送' : '午前の搬送') +
        (i
          ? line('M358 99l32 -12 36 14 32 -13v35l-32 11 -36 -12 -32 13zM390 87v35M426 101v33')
          : line('M58 107h184M58 119h184', 4)) +
        label(x, 176, p ? (i ? '地図・方位盤' : '封印のまま') : i ? '村瀬 理央' : '久世 遥', 23) +
        label(x, 234, i ? '右の台' : '左の台'),
    )
    .join('');
}
function monitor(p) {
  const phase = p % 7,
    amount = [0, 9, 18, 29, 34, 40, 40][phase];
  return (
    box(44, 26, 472, 181) +
    label(280, 64, '校内スタジオ　／　経過 ' + p + ' 秒') +
    line(
      'M90 92Q220 ' +
        (90 + amount) +
        ' 422 ' +
        (92 + amount) +
        'v50Q220 ' +
        (142 + amount) +
        ' 90 142ZM411 ' +
        (142 + amount) +
        'q12 0 9 18',
      3,
    ) +
    line('M441 90l' + (phase > 1 ? 24 : 0) + ' 45', 8) +
    dot(441 + (phase > 1 ? 24 : 0), 135, 9) +
    label(
      280,
      236,
      phase === 0 ? '白い糸が小指に絡む' : phase === 1 ? '小指が糸から離れる' : '横断幕がたわむ',
      16,
    )
  );
}
function waves(p) {
  const seq = (y, offset) =>
    line('M30 ' + y + 'H530', 1) +
    ticks(195, (i) => {
      const x = 40 + i * 2.15 + offset;
      const amp =
        i < 14
          ? 34 * Math.exp(-i / 12)
          : i > 55 && i < 97
            ? 20
            : i > 118 && i < 165
              ? i > 141 && i < 149
                ? 2
                : 24
              : 2;
      return line('M' + x + ' ' + y + 'v' + Math.sin(i * 1.7) * amp, 1.7);
    });
  return (
    label(82, 38, '13:11') +
    seq(75, 0) +
    label(82, 141, '15:46') +
    seq(175, (p - 4) * 13) +
    line('M351 29V215', 1) +
    label(280, 234, '下の波形を左右にずらす　／　模式図', 16)
  );
}
function mechanism(p) {
  const offset = p ? 0 : 94;
  return (
    box(75, 118, 390, 82) +
    label(265, 169, '提出する者は武器を預ける。', 22) +
    box(75 + offset, 44, 390, 74, '#494e49') +
    label(222 + offset, 93, '提出は任意。', 23) +
    line('M' + (405 + offset) + ' 118q10 -42 28 0M405 118q10 42 28 0', 4)
  );
}
const plates = [
  [
    '天井の二つの口',
    ['e07b', 'e07c'],
    ['廊下', '点検路'],
    (p) =>
      box(28, 130, 170, 79) +
      box(360, 130, 170, 79) +
      label(112, 177, '講堂・演台') +
      label(446, 177, '寝台') +
      label(280, 201, '廊下') +
      line('M112 130V54H446V130M198 183H360', 2) +
      (p
        ? line('M112 165V54H446V165', 6) + label(280, 36, '鎖のある点検路')
        : line('M198 183H360', 7)),
    '廊下が無人でも、演台から寝台へ行けるだろうか。',
  ],
  [
    '敷居の白粉',
    ['e23b', 'e23c'],
    ['鉢が傾く前', '水があふれた後'],
    (p) =>
      label(90, 48, '敷居') +
      label(440, 48, '水路の縁') +
      line('M70 71V210M463 71V210') +
      ticks(7, (i) => box(91 + i * 49, 107 + (i % 2) * 52, 36, 21, '#d4d1bd')) +
      (p ? ticks(6, (i) => line('M349 ' + (85 + i * 21) + 'q20 -13 44 0t44 0t44 0t44 0', 4)) : '') +
      label(273, 235, '白粉のついた靴跡'),
    '水跡と靴跡のどちらが上にあるか。',
  ],
  ['横断幕の記録', ['e14b'], 14, monitor, '時間を送って、小指が同じ糸に触れる間隔を測る。'],
  [
    '展示ホールの床',
    ['e10a', 'e10b', 'e10c'],
    ['発見時', '一打の瞬間'],
    wall,
    '指先の位置を変えず、東室と西室の境を比べる。',
  ],
  [
    '貯水塔の門',
    ['e04a', 'e04b', 'e04c'],
    ['配置図', '切れ端', '銃撃の瞬間'],
    hall,
    '門から校内を見たとき、塔は左手前、校舎は右奥にある。',
  ],
  [
    '二台の封印',
    ['e08a', 'e08c'],
    ['名札を見る', '覆いを見る'],
    tags,
    '札を掛け直すだけなら覆いの封は切れない。',
  ],
  [
    '旧写真室の窓',
    ['e25b'],
    ['写真のまま', '左右を反転'],
    picture,
    '実物の留め金は右。校章の文字は左から白、鐘の順。',
  ],
  [
    '屋上と地下',
    ['e29a', 'e29b', 'e29c'],
    ['二つの階', '床を重ねる'],
    (p) =>
      box(55, 85, 221, 115) +
      box(276, 85 - (p ? 0 : 51), 221, 115) +
      line('M101 162l57 -43 63 21 55 -4 M276 ' + (p ? 136 : 85) + 'l100 8 48 -23m-48 23 52 16', 5) +
      label(150, 231, '地下') +
      label(401, 231, '屋上'),
    '白線の端と、先が二つに分かれた傷を確かめる。',
  ],
  [
    '掲示と紙片',
    ['e30b'],
    ['切れた紙', '端を合わせる'],
    mechanism,
    '花の上下をそろえ、句点の位置を確認する。',
  ],
  [
    '二つの放送',
    ['e34b', 'e06b', 'speakerLog'],
    8,
    waves,
    '末尾の二音を重ねる。二音目の途中だけ音が割れている。',
  ],
  [
    '二つの計数器',
    ['e35b', 'e35c'],
    9,
    (p) =>
      label(128, 57, '表口・入場') +
      label(430, 57, '裏口・退場') +
      label(128, 140, Math.ceil(p / 2), 55) +
      label(430, 140, Math.floor(p / 2), 55) +
      label(280, 209, p ? (p % 2 ? '同じ靴が表口に入る' : '同じ靴が裏口を出る') : '最初の一歩の前'),
    '一本ずつ線を増やしてみよう。何人の靴を見たか。',
  ],
  [
    '試験室の水位',
    ['e15a', 'e15b'],
    ['発見時', '満水', '排水中'],
    (p) =>
      box(65, 32, 430, 174) +
      box(
        66,
        p === 1 ? 61 : p === 2 ? 146 : 200,
        428,
        p === 1 ? 144 : p === 2 ? 59 : 5,
        '#526663',
      ) +
      line('M60 61H500M280 206V183', 3) +
      label(280, 100, '壁の水位線') +
      label(280, 235, '床の継ぎ目'),
    '床の位置と水位線は変わらない。動いたのは何だろう。',
  ],
  [
    '二つの反射',
    ['e39b', 'e40c'],
    ['直前', '22:53:58', '22:54'],
    (p) =>
      label(139, 53, '鍵の輪') +
      label(420, 53, '手首のバンド') +
      box(80, 87, 118, 79) +
      box(361, 87, 118, 79) +
      (p === 1 ? '' : dot(139, 125, 13) + dot(420, 125, 13)) +
      label(
        280,
        223,
        ['両方に光が映る', '光が消え、左右から二つの痕が重なる', 'どちらの手も動かない'][p],
      ),
    '左右の再現で、同じ明かりが消えた瞬間を探す。',
  ],
];
export const studies = plates.map(([title, requires, options, draw, question]) => ({
  title,
  requires,
  options,
  draw,
  question,
}));
export function readyStudies(state) {
  return studies.filter((s) => s.requires.every((id) => state.records.includes(id)));
}

// A short synthesized comparison, not a reconstruction of an actual sound recording.
let ctx;
export function stopSample() {
  if (ctx) ctx.close().catch(() => {});
  ctx = null;
}
function sample(offset) {
  stopSample();
  ctx = new AudioContext();
  for (const start of offset === null ? [0] : [0, offset]) {
    for (const [t, hz, d] of [
      [0, 155, 0.08],
      [0.58, 660, 0.32],
      [1.15, 494, 0.41],
    ]) {
      const time = ctx.currentTime + 0.22 + start + t;
      const osc = ctx.createOscillator(),
        env = ctx.createGain();
      osc.type = hz === 155 ? 'triangle' : 'sine';
      osc.frequency.value = hz;
      env.gain.setValueAtTime(0, time);
      env.gain.linearRampToValueAtTime(0.09, time + 0.008);
      if (hz === 494) {
        env.gain.setValueAtTime(0.06, time + 0.15);
        env.gain.setValueAtTime(0, time + 0.16);
        env.gain.setValueAtTime(0.05, time + 0.22);
      }
      env.gain.linearRampToValueAtTime(0, time + d);
      osc.connect(env).connect(ctx.destination);
      osc.start(time);
      osc.stop(time + d);
    }
  }
}
export function studyView(plate, el, button) {
  const pane = el('div', null, 'study'),
    bar = el('div', null, 'v-actions'),
    art = el('div'),
    alt = el('p', null, 'caption4');
  const range = typeof plate.options === 'number';
  alt.setAttribute('aria-live', 'polite');
  let pos = 0;
  function draw(p) {
    pos = p;
    art.innerHTML = '<svg aria-hidden="true" viewBox="0 0 560 255">' + plate.draw(p) + '</svg>';
    alt.textContent =
      (plate.draw === wall
        ? (p ? '間仕切りは目盛り６。西室に凪、東室に遥。' : '間仕切りは目盛り４。') +
          '指先は目盛り５。'
        : plate.draw === picture
          ? p
            ? '留め金は右。文字は「白鐘」。'
            : '留め金は左。文字は裏返っている。'
          : [...art.querySelectorAll('text')].map((t) => t.textContent).join(' ／ ')) +
      (range ? '　／　' + p + ' / ' + plate.options : '');
    for (const b of bar.querySelectorAll('[data-view]'))
      b.setAttribute('aria-pressed', Number(b.dataset.view) === p);
  }
  if (range) {
    const slider = el('input');
    slider.type = 'range';
    slider.min = 0;
    slider.max = plate.options;
    slider.value = 0;
    slider.setAttribute('aria-label', plate.title);
    slider.oninput = () => draw(+slider.value);
    bar.append(slider);
    if (plate.draw === waves && window.AudioContext)
      bar.append(
        button('音を単独で聴く', () => sample(null)),
        button('重ねて聴く', () => sample((pos - 4) * 0.05)),
        button('停止', stopSample),
      );
  } else
    plate.options.forEach((s, i) => {
      const b = button(s, () => draw(i));
      b.dataset.view = i;
      bar.append(b);
    });
  pane.append(el('h3', plate.title), art, bar, alt, el('p', plate.question));
  draw(0);
  return pane;
}
