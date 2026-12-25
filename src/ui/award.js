/** Chữ của lễ trao huy chương: tên giải, danh hiệu của mình, bảng tên dưới từng bục, hạng của những người còn lại. Cảnh 3D ở core/ceremony.js. */
import { emblem, tint } from './emblems.js';
import { tr } from '../core/lang.js';

export const PRIZE = { 1: tr('Huy chương vàng'), 2: tr('Huy chương bạc'), 3: tr('Huy chương đồng') };
export const AWARD_SCREEN = ['award', '<div class="won" id="aw-head"></div><div class="plates" id="aw-plates"></div><ol class="rest" id="aw-rest" data-allow-scroll></ol><p class="gain" id="aw-gain"></p><button class="btn gold" id="aw-go"></button><i class="flash"></i>', 'result ev award'];

/**
 * @param {{ev:object, sub:string, place:number|null, rows:{place:number, name:string, mark:string, note:string, me:boolean, flag?:string}[], gain:string, act:string, label:string}} a rows theo thứ hạng; chữ đã thoát html
 * @returns {{n:number, place:(p:object[])=>void}} số người trên bục, và hàm đặt bảng tên theo vị trí bục trên màn hình
 */
export function fillAward(menu, { ev, sub, place, rows, gain = '', act, label }) {
  const $ = (s) => document.getElementById('aw-' + s), top = rows.filter((r) => r.place <= 3).slice(0, 4), rest = rows.filter((r) => !top.includes(r)), go = $('go');
  menu.screens.award.style.cssText = tint(ev);
  $('head').innerHTML = `${emblem(ev)}<div><small>${sub}</small><h2>${PRIZE[place] || tr('%s vô địch', top[0].name)}</h2></div>`;
  $('plates').innerHTML = top.map((r, i) => `<div class="p${Math.min(3, i + 1)} ${r.me ? 'me' : ''}">${r.mark}<b>${r.name}</b><small>${r.note}</small></div>`).join('');
  $('rest').innerHTML = rest.map((r) => `<li class="${r.me ? 'me' : ''}"><i class="no">${r.place}</i>${r.mark}<b>${r.name}</b><small>${r.note}</small></li>`).join('');
  $('gain').innerHTML = gain;
  go.dataset.act = act; go.textContent = label;
  menu.show('award');
  const plates = [...$('plates').children];
  return { n: top.length, place: (p) => plates.forEach((e, i) => { e.style.transform = `translate(${(p[i].x * innerWidth).toFixed(1)}px, ${(p[i].low * innerHeight).toFixed(1)}px) translate(-50%, 0)`; e.style.width = `${(p[i].wide * innerWidth - 6).toFixed(1)}px`; }) };
}
