/** Mảnh giao diện dùng chung giữa các màn. */
import { icon } from './icons.js';

export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;
export const head = (title, extra = '', back = 'main') => `<header><button class="ico" data-act="${back}" aria-label="Quay lại">${icon('back')}</button><h2>${title}</h2>${extra}</header>`;
