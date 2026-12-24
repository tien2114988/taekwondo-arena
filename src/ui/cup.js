/** Màn giải đấu của một nhóm bạn: phòng chờ, nhánh đấu hoặc bảng vòng tròn, trận tới của mình. Luật và bốc thăm nằm ở máy chủ. */
import { btn, head } from './parts.js';
import { icon, badge } from './icons.js';
import { emblem, tint } from './emblems.js';
import { esc } from './hud.js';
import { sides } from './bracket.js';

const EV = { id: 'cup', name: '' }, STAGE = { 1: 'Chung kết', 2: 'Bán kết', 4: 'Tứ kết', 8: 'Vòng 1/8' };
const seg = (act, opts, now, off) => `<div class="seg">${opts.map(([v, l]) => `<button data-act="${act}" data-${act}="${v}" aria-pressed="${v === now}" ${off ? 'disabled' : ''}>${l}</button>`).join('')}</div>`;
export const CUP_SCREENS = [
  ['cup', `${head('<span id="cup-name"></span>', `<span class="code" id="cup-code"></span>${btn('share', 'Mời bạn', 'primary')}${btn('exit', 'Rời giải', 'ghost')}`)}<div class="cup" id="cup-body"></div><div class="fixture" id="cup-bar"></div>`, 'page ev'],
  ['quitcup', `<h2>Rời giải?</h2><p class="note">Các trận còn lại của bạn sẽ bị xử thua</p><nav>${btn('friend', 'Ở lại', 'primary')}${btn('exitcup', 'Rời giải', 'ghost')}</nav>`],
];

const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const mine = (m, me) => m.a === me || m.b === me;
/** Trận đang gọi tên mình; `ready`: mình đã bấm sẵn sàng, `rival`: đối thủ đang chờ. */
export function turn({ cup, me }) {
  const m = cup?.ms.find((x) => x.left !== null && mine(x, me));
  return m && { m, ready: m.a === me ? m.ra : m.rb, rival: m.a === me ? m.rb : m.ra };
}
const rounds = (ms) => ms.reduce((o, m) => { (o[m.r] ??= []).push(m); return o; }, []);

/** @param {object} room tin 'room' của máy chủ, kèm `at` = lúc nhận */
export function drawCup(room) {
  const { cup, players, me, host, secs, code } = room, $ = (s) => document.getElementById('cup-' + s), body = $('body'), name = (i) => esc(players[i].name), face = (i) => badge(players[i].name).outerHTML;
  document.getElementById('menu-cup').style.cssText = tint(EV);
  $('name').textContent = cup.name;
  $('code').textContent = code;
  document.querySelector('#menu-cup [data-act="share"]').hidden = cup.run;
  if (!cup.run) {
    const boss = host ? me : 0, n = players.length;
    body.innerHTML = `<div class="crew" data-allow-scroll>${players.map((p, i) => `<div class="${i === me ? 'me' : ''} ${p.away ? 'away' : ''}">${face(i)}<b>${name(i)}</b>${i === boss ? icon('crown') : ''}<small>${p.away ? 'Vắng' : ''}</small>${i === me ? '' : `<button class="flagged" data-act="seat" data-i="${i}" aria-label="Báo cáo hoặc chặn ${name(i)}">${icon('flag')}</button>`}</div>`).join('')}${n < cup.max[cup.fmt] ? `<button data-act="share"><i class="badge">${icon('plus')}</i><b>Mời bạn</b></button>` : ''}</div>`;
    $('bar').innerHTML = `${seg('fmt', [['ko', 'Loại trực tiếp'], ['league', 'Vòng tròn']], cup.fmt, !host)}${seg('secs', [[60, '1:00'], [90, '1:30'], [120, '2:00']], secs, !host)}${host ? `<button class="btn gold" data-act="start" ${n < cup.min ? 'disabled' : ''}>${n < cup.min ? `Cần ${cup.min} người` : 'Bốc thăm'}</button>` : `<p>Chờ ${name(boss)} bốc thăm</p>`}`;
    return;
  }
  const by = rounds(cup.ms), ko = cup.fmt === 'ko', stage = (m) => (ko ? STAGE[by[m.r].length] : `Vòng ${m.r + 1}`), score = (m, k) => (m.s ? m.s[k] : '');
  if (ko) {
    const slot = (m, k) => { const i = k ? m.b : m.a; return i === null ? (m.w === null ? '<span class="slot tbd"></span>' : '') : `<span class="slot ${i === me ? 'me' : ''} ${m.w === null ? '' : m.w === i ? 'win' : 'out'}">${face(i)}<b>${name(i)}</b><u>${score(m, k)}</u></span>`; };
    const state = (m) => (m.on ? 'live' : mine(m, me) ? (m.left !== null ? 'mine' : m.w === me ? 'lit' : '') : ''), match = (m) => `<div class="mt ${state(m)}">${slot(m, 0)}${slot(m, 1)}</div>`;
    const [l, r] = sides(by.slice(0, -1).map((ms) => ({ name: STAGE[ms.length], ms, cls: '' })), (m) => `<div class="cell ${state(m)}">${match(m)}</div>`);
    body.innerHTML = `<div class="bk names n${by[0].length * 2}">${l}<div class="mid">${emblem(EV)}<h4>Chung kết</h4>${match(by.at(-1)[0])}</div>${r}</div>`;
  } else {
    const side = (m, i) => `<b class="${m.w === i ? 'win' : ''} ${i === me ? 'me' : ''}">${name(i)}</b>`;
    body.innerHTML = `<div class="league"><div data-allow-scroll><table><tr><th></th><th>Võ sĩ</th><th>Thắng</th><th>Thua</th><th>Hiệp</th><th>Điểm</th></tr>${cup.rows.map((r, k) => `<tr class="${r.i === me ? 'me' : ''} ${r.out ? 'away' : ''}"><td class="no">${k + 1}</td><td><span>${face(r.i)}<b>${name(r.i)}</b></span></td><td>${r.w}</td><td>${r.l}</td><td>${r.d > 0 ? '+' : ''}${r.d}</td><td><b>${r.pts}</b></td></tr>`).join('')}</table></div>
      <div class="games" data-allow-scroll>${by.map((ms, k) => `<h4>Vòng ${k + 1}</h4>${ms.map((m) => `<p class="${m.on ? 'live' : ''} ${mine(m, me) && m.left !== null ? 'mine' : ''}">${side(m, m.a)}<span>${m.s ? m.s.join(' – ') : m.on ? 'Đang đấu' : 'vs'}</span>${side(m, m.b)}</p>`).join('')}`).join('')}</div></div>`;
    body.querySelector('.games .mine, .games .live')?.scrollIntoView({ block: 'nearest' });
  }
  const t = turn(room), champ = cup.over && cup.rows[0], last = cup.ms.findLast((m) => mine(m, me) && m.b !== null), alive = !players[me]?.out && (ko ? !(last?.w >= 0 && last.w !== me) : cup.ms.some((m) => m.w === null && mine(m, me)));
  const who = (i, side, ok) => `<div class="face ${side}">${face(i)}<span><b>${name(i)}</b><small>${ok ? 'Đã sẵn sàng' : players[i].away ? 'Đang vắng' : players[i].busy ? 'Đang đấu' : ''}</small></span></div>`;
  $('bar').innerHTML = t ? `${who(t.m.a, 'chung', t.m.ra)}<em>${stage(t.m)}<time></time></em>${who(t.m.b, 'hong', t.m.rb)}${btn('ready', t.ready ? 'Huỷ' : 'Sẵn sàng', t.ready ? 'ghost' : 'gold')}`
    : champ ? `<p>${icon('trophy')} ${name(champ.i)} vô địch</p>${btn('award', 'Trao giải', host ? '' : 'gold')}${host ? btn('again', 'Giải mới', 'gold') : ''}`
      : `<p>${alive ? 'Chờ trận tới' : ko && last ? `Bạn dừng ở ${stage(last).toLowerCase()}` : 'Bạn đã đấu xong'}</p>`;
}
/** Đồng hồ gọi tên, chạy mỗi giây. */
export function tickCup(room) {
  const t = turn(room), e = document.querySelector('#cup-bar time');
  if (t && e) e.textContent = clock(t.m.left - (performance.now() - room.at));
}

/** Kết quả để làm lễ trao huy chương. */
export function podium({ cup, players, me }) {
  const rows = cup.rows.map((r) => ({ place: r.n, name: esc(players[r.i].name), mark: badge(players[r.i].name).outerHTML, me: r.i === me, note: cup.fmt === 'ko' ? '' : `${r.pts} điểm` })), my = rows.find((r) => r.me);
  return { ev: EV, sub: esc(cup.name), place: my.place, rows, act: 'friend', label: 'Về giải' };
}
