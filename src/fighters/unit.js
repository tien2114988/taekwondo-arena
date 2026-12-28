/** Tên đơn vị in sau tà áo và hiện trên bảng điểm: mã nước ba chữ, tên đoàn, hoặc chữ người chơi tự nhập. Mobile: core/unit.gd. */
import { settings } from '../core/settings.js';
import { cleanUnit } from '../../server/rules.js';

/** Mã cờ → mã Olympic. */
export const IOC = Object.fromEntries('THTHA PHPHI VNVIE SGSGP IDINA MYMAS MMMYA LALAO TLTLS KHCAM BNBRU KRKOR IRIRI CNCHN UZUZB JOJOR TWTPE KZKAZ SAKSA JPJPN ININD PKPAK LBLBN AFAFG MNMGL KGKGZ TJTJK HKHKG NPNEP QAQAT AEUAE PSPLE LKSRI MOMAC BHBRN OMOMA BTBHU TRTUR HRCRO HUHUN GBGBR FRFRA ITITA ESESP BEBEL RSSRB GRGRE AZAZE PLPOL DKDEN DEGER BRBRA USUSA MXMEX CACAN COCOL CUCUB CLCHI ARARG DODOM TNTUN CICIV EGEGY MAMAR NENIG SNSEN MLMLI NGNGR BFBUR KEKEN AUAUS PGPNG FJFIJ TOTGA NZNZL WSSAM'.split(' ').map((s) => [s.slice(0, 2), s.slice(2)]));

/** Cờ (dạng chữ) của một mã Olympic, không phải mã nước thì trống. */
export const flagOf = (unit) => { const c = Object.keys(IOC).find((k) => IOC[k] === unit); return c ? String.fromCodePoint(...[...c].map((l) => 127397 + l.charCodeAt())) : ''; };

/** Tên rút còn ba chữ: từ ba tiếng thì lấy chữ đầu mỗi tiếng, ngắn hơn thì lấy ba chữ đầu. */
export function shortName(name) {
  const w = name.normalize('NFD').replace(/\p{M}/gu, '').normalize('NFC').replace(/đ/gi, 'D').toUpperCase().replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean);
  return [...(w.length > 2 ? w.slice(-3).map((x) => [...x][0]) : w).join('')].slice(0, 3).join('');
}
/** Gửi cho máy kia khi người chơi ẩn chữ trên áo; bản cũ thì in ra đúng dấu gạch này. */
const HIDDEN = '-';
/** Của mình: chữ tự nhập (đang ẩn thì bỏ qua), không thì đơn vị đang khoác áo ở giải (`team`), không thì tên rút gọn. */
export const myUnit = (team = '') => (settings.unitOn && cleanUnit(settings.unit)) || team || shortName(settings.name) || 'VIE';
/** Của đối thủ online; máy và bản cũ không gửi thì rút từ tên. */
export const unitOf = (p) => { const u = cleanUnit(p.unit); return (u !== HIDDEN && u) || shortName(p.name) || 'TKD'; };
/** Chữ in lên áo: như trên, nhưng ai ẩn thì để áo trắng. Bảng điểm và bảng dẫn đoàn vẫn cần chữ nên không dùng hàm này. */
export const myPrint = (team) => (settings.unitOn ? myUnit(team) : '');
export const printOf = (p) => (cleanUnit(p.unit) === HIDDEN ? '' : unitOf(p));
export const sentUnit = () => myPrint() || HIDDEN;
