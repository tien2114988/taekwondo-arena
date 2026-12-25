/** Mảnh giao diện dùng chung giữa các màn. */
import { icon } from './icons.js';
import { lang, tr } from '../core/lang.js';

export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
export const btn = (act, label, cls = '') => `<button class="btn ${cls}" data-act="${act}">${label}</button>`;
/** Trang chữ của game (điều khoản, quyền riêng tư, hỗ trợ), mở ở tab khác. */
export const doc = (file, label, cls = '') => `<a class="${cls}" href="/${file}.html${lang === 'vi' ? '' : lang === 'ko' ? '#ko' : '#en'}" target="_blank" rel="noopener">${label}</a>`;
export const TITLE = '<h1><span class="logo1">Taekwondo</span> <span class="logo2">Tournament</span></h1>';
export const head = (title, extra = '', back = 'main') => `<header><button class="ico" data-act="${back}" aria-label="${tr('Quay lại')}">${icon('back')}</button><h2>${title}</h2>${extra}</header>`;
