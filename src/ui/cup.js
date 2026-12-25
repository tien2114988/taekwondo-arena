/** Màn giải đấu của một nhóm bạn: phòng chờ, nhánh đấu hoặc bảng vòng tròn, trận tới của mình. Luật và bốc thăm nằm ở máy chủ. */
import { btn, head } from './parts.js';
import { cupName, tr } from '../core/lang.js';
import { icon, badge } from './icons.js';
import { emblem, tint } from './emblems.js';
import { esc } from './hud.js';
import { sides } from './bracket.js';

const EV = { id: 'cup', name: '' }, STAGE = { 1: tr('Chung kết'), 2: tr('Bán kết'), 4: tr('Tứ kết'), 8: tr('Vòng 1/8') };
const seg = (act, opts, now, off) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-${act}="${v}" aria-pressed="${v === now}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
export const gapRule = (now, off) => `<span>${tr('Điểm tuyệt đối')}</span>${seg('gap', [[12, 12], [15, 15], [20, 20], [0, tr('Không')]], now, off)}`;
export const CUP_SCREENS = [
  ['cup', `${head('<span id="cup-name"></span>', `<span class="code" id="cup-code"></span>${btn('share', tr('Mời bạn'), 'primary')}${btn('men', '')}${btn('exit', tr('Rời giải'), 'ghost')}`)}<div class="cup" id="cup-body"></div><div class="fixture" id="cup-bar"></div>`, 'page ev'],
  ['quitcup', `<h2>${tr('RỜI GIẢI?')}</h2><p class="note">${tr('Các trận còn lại của bạn sẽ bị xử thua')}</p><nav>${btn('friend', tr('Ở lại'), 'primary')}${btn('exitcup', tr('Rời giải'), 'ghost')}</nav>`],
  ['kick', `<h2 id="cup-who"></h2><p class="note" id="cup-fate"></p><nav>${btn('friend', tr('Huỷ'), 'primary')}${btn('kicked', tr('Xoá khỏi giải'), 'ghost')}</nav>`],
];

const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const mine = (m, me) => m.a === me || m.b === me;
/** Trận đang gọi tên mình; `ready`: mình đã bấm sẵn sàng, `rival`: đối thủ đang chờ. */
export function turn({ cup, me }) {
  const m = cup?.ms.find((x) => x.left !== null && mine(x, me));
  return m && { m, ready: m.a === me ? m.ra : m.rb, rival: m.a === me ? m.rb : m.ra };
}
const rounds = (ms) => ms.reduce((o, m) => { (o[m.r] ??= []).push(m); return o; }, []);

/** Ai trong giải; chủ giải thì có nút xoá từng người (đang trong sân thì đợi xong trận). */
function crew({ cup, players, me, host }, name, face) {
  const boss = host ? me : 0, less = (i) => `<button class="flagged" data-act="kick" data-i="${i}" ${cup.ms.some((m) => m.on && mine(m, i)) ? 'disabled' : ''} aria-label="${tr('Xoá %s khỏi giải?', name(i))}">${icon('cross')}</button>`;
  return `<div class="crew" data-allow-scroll>${players.map((p, i) => (p.out ? '' : `<div class="${i === me ? 'me' : ''} ${p.away ? 'away' : ''}">${face(i)}<b>${name(i)}</b>${i === boss ? icon('crown') : ''}<small>${p.away ? tr('Vắng') : ''}</small>${i === me ? '' : `<button class="flagged" data-act="seat" data-i="${i}" aria-label="${tr('Báo cáo hoặc chặn %s', name(i))}">${icon('flag')}</button>${host ? less(i) : ''}`}</div>`)).join('')}${!cup.run && players.length < cup.max[cup.fmt] ? `<button data-act="share"><i class="badge">${icon('plus')}</i><b>${tr('Mời bạn')}</b></button>` : ''}</div>`;
}

/** @param {object} room tin 'room' của máy chủ, kèm `at` = lúc nhận  @param {boolean} men giải đang đấu mà chủ giải mở danh sách để xoá người */
export function drawCup(room, men) {
  const { cup, players, me, host, secs, code } = room, $ = (s) => document.getElementById('cup-' + s), body = $('body'), name = (i) => esc(players[i].name), face = (i) => badge(players[i].name).outerHTML;
  document.getElementById('menu-cup').style.cssText = tint(EV);
  $('name').textContent = cupName(cup.name);
  $('code').textContent = code;
  const button = (act) => document.querySelector(`#menu-cup [data-act="${act}"]`), can = host && cup.run && !cup.over;
  button('share').hidden = cup.run;
  button('men').hidden = !can; button('men').textContent = men ? tr('Xong') : tr('Xoá người');
  if (!cup.run) {
    const boss = host ? me : 0, n = players.length;
    body.innerHTML = `${crew(room, name, face)}<div class="rule">${gapRule(cup.gap, !host)}</div>`;
    $('bar').innerHTML = `${seg('fmt', [['ko', tr('Loại trực tiếp')], ['league', tr('Vòng tròn')]], cup.fmt, !host)}${seg('secs', [[60, '1:00'], [90, '1:30'], [120, '2:00']], secs, !host)}${host ? `<button class="btn gold" data-act="start" ${n < cup.min ? 'disabled' : ''}>${n < cup.min ? tr('Cần %d người', cup.min) : tr('BỐC THĂM')}</button>` : `<p>${tr('Chờ %s bốc thăm', name(boss))}</p>`}`;
    return;
  }
  if (men && can) { body.innerHTML = crew(room, name, face); $('bar').innerHTML = `<p>${tr('Người bị xoá thua các trận còn lại')}</p>`; return; }
  const by = rounds(cup.ms), ko = cup.fmt === 'ko', stage = (m) => (ko ? STAGE[by[m.r].length] : tr('Vòng %d', m.r + 1)), score = (m, k) => (m.s ? m.s[k] : '');
  if (ko) {
    const slot = (m, k) => { const i = k ? m.b : m.a; return i === null ? (m.w === null ? '<span class="slot tbd"></span>' : '') : `<span class="slot ${i === me ? 'me' : ''} ${m.w === null ? '' : m.w === i ? 'win' : 'out'}">${face(i)}<b>${name(i)}</b><u>${score(m, k)}</u></span>`; };
    const state = (m) => (m.on ? 'live' : mine(m, me) ? (m.left !== null ? 'mine' : m.w === me ? 'lit' : '') : ''), match = (m) => `<div class="mt ${state(m)}">${slot(m, 0)}${slot(m, 1)}</div>`;
    const [l, r] = sides(by.slice(0, -1).map((ms) => ({ name: STAGE[ms.length], ms, cls: '' })), (m) => `<div class="cell ${state(m)}">${match(m)}</div>`);
    body.innerHTML = `<div class="bk names n${by[0].length * 2}">${l}<div class="mid">${emblem(EV)}<h4>${tr('Chung kết')}</h4>${match(by.at(-1)[0])}</div>${r}</div>`;
  } else {
    const side = (m, i) => `<b class="${m.w === i ? 'win' : ''} ${i === me ? 'me' : ''}">${name(i)}</b>`;
    body.innerHTML = `<div class="league"><div data-allow-scroll><table><tr><th></th><th>${tr('Võ sĩ')}</th><th>${tr('Thắng')}</th><th>Thua</th><th>${tr('Hiệp')}</th><th>${tr('Điểm')}</th></tr>${cup.rows.map((r, k) => `<tr class="${r.i === me ? 'me' : ''} ${r.out ? 'away' : ''}"><td class="no">${k + 1}</td><td><span>${face(r.i)}<b>${name(r.i)}</b></span></td><td>${r.w}</td><td>${r.l}</td><td>${r.d > 0 ? '+' : ''}${r.d}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>
      <div class="games" data-allow-scroll>${by.map((ms, k) => `<h4>${tr('Vòng %d', k + 1)}</h4>${ms.map((m) => `<p class="${m.on ? 'live' : ''} ${mine(m, me) && m.left !== null ? 'mine' : ''}">${side(m, m.a)}<span>${m.s ? m.s.join(' – ') : m.on ? tr('Đang đấu') : 'vs'}</span>${side(m, m.b)}</p>`).join('')}`).join('')}</div></div>`;
    body.querySelector('.games .mine, .games .live')?.scrollIntoView({ block: 'nearest' });
  }
  const t = turn(room), champ = cup.over && cup.rows[0], last = cup.ms.findLast((m) => mine(m, me) && m.b !== null), alive = !players[me]?.out && (ko ? !(last?.w >= 0 && last.w !== me) : cup.ms.some((m) => m.w === null && mine(m, me)));
  const who = (i, side, ok) => `<div class="face ${side}">${face(i)}<span><b>${name(i)}</b><small>${ok ? tr('Đã sẵn sàng') : players[i].away ? tr('Đang vắng') : players[i].busy ? tr('Đang đấu') : ''}</small></span></div>`;
  $('bar').innerHTML = t ? `${who(t.m.a, 'chung', t.m.ra)}<em>${stage(t.m)}<time></time></em>${who(t.m.b, 'hong', t.m.rb)}${btn('ready', t.ready ? tr('Huỷ') : tr('Sẵn sàng'), t.ready ? 'ghost' : 'gold')}`
    : champ ? `<p>${icon('trophy')} ${tr('%s vô địch', name(champ.i))}</p>${btn('award', tr('Trao giải'), host ? '' : 'gold')}${host ? btn('again', tr('GIẢI MỚI'), 'gold') : ''}`
      : `<p>${alive ? tr('Chờ trận tới') : ko && last ? tr('Bạn dừng ở %s', stage(last).toLowerCase()) : tr('Bạn đã đấu xong')}</p>`;
}
/** Đồng hồ gọi tên, chạy mỗi giây. */
export function tickCup(room) {
  const t = turn(room), e = document.querySelector('#cup-bar time');
  if (t && e) e.textContent = clock(t.m.left - (performance.now() - room.at));
}

/** Kết quả để làm lễ trao huy chương. */
export function podium({ cup, players, me }) {
  const rows = cup.rows.map((r) => ({ place: r.n, name: esc(players[r.i].name), mark: badge(players[r.i].name).outerHTML, me: r.i === me, note: cup.fmt === 'ko' ? '' : tr('%d điểm', r.pts) })), my = rows.find((r) => r.me);
  return { ev: EV, sub: esc(cupName(cup.name)), place: my.place, rows, act: 'friend', label: tr('Về giải') };
}
