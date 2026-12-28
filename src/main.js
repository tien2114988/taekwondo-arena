import { lang, tr } from './core/lang.js';
import { Engine } from './core/engine.js';
import { Arena } from './core/arena.js';
import { Referee } from './core/referee.js';
import { Medics, MEDIC_TIME } from './core/medics.js';
import { Ceremony } from './core/ceremony.js';
import { CameraRig } from './core/cameraRig.js';
import { Intro } from './core/intro.js';
import { Escort } from './core/escort.js';
import { settings, setSetting, onSettings } from './core/settings.js';
import { Keyboard, PlayerInput } from './input/keyboard.js';
import { TouchPad } from './input/touch.js';
import { rankIcon } from './ui/ranks.js';
import { rankFor } from './net/rank.js';
import { isTouchDevice, isPortraitTouch } from './input/index.js';
import { AIController, AI_PRESETS, presetFor } from './ai/aiController.js';
import { Training, FIRST, FREE, LESSONS, PADDLE, REACH } from './ai/training.js';
import { Bag } from './core/bag.js';
import { Backstage, makeCoach } from './core/backstage.js';
import { Gym, LEGS } from './core/gym.js';
import { WeighIn } from './core/weighin.js';
import { JOBS } from './career/camp.js';
import { Corner } from './career/story.js';
import { AssetStore } from './fighters/assetStore.js';
import { Fighter, THUD } from './fighters/fighter.js';
import * as purse from './core/purse.js';
import { FACES, HITS, isWoman, look, mine } from './fighters/looks.js';
import { IOC, flagOf, myPrint, myUnit, printOf, shortName, unitOf } from './fighters/unit.js';
import { NO_INTENT, STEP } from './fighters/fighterCore.js';
import { CFG, RULES } from './combat/config.js';
import { Combat } from './combat/combat.js';
import { roundsWon } from './combat/scoring.js';
import { CombatFX } from './combat/fx.js';
import { Hud, esc } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { Lobby } from './ui/lobby.js';
import { CareerScreens, sign } from './ui/career.js';
import { fillAward } from './ui/award.js';
import { icon } from './ui/icons.js';
import { SERVER } from './net/online.js';
import { stateHash } from './net/lockstep.js';
import { Ahead, quiet } from './net/ahead.js';
import { sfx } from './audio/sfx.js';
import { initShell, enterImmersive } from './ui/shell.js';

document.documentElement.lang = lang;
document.querySelector('#rotate-notice p').textContent = tr('Xoay ngang điện thoại để chơi');
document.querySelector('#loading .txt').textContent = tr('Đang tải');
initShell();
sfx.loadVolume();
sfx.prepare();
const engine = new Engine(document.getElementById('game-canvas'));
const arena = new Arena(engine.scene, engine.farScene);
const rig = new CameraRig(engine.camera);
const root = document.getElementById('ui-root');
const loading = document.getElementById('loading');
const BIG = ['games', 'final', 'slam', 'oly']; // giải lớn đấu trên sân tím
const CARD = 2.6;     // giây hiện bảng tên hai người trước trận online
const SILENT = 8000;  // mili giây đầu trận không nghe thấy đối thủ thì cứ vào trận
const GRACE = 30;     // giây chờ một người rớt mạng vào lại, cộng dồn cả trận

async function boot() {
  const gpu = engine.init().then(() => arena.reflections(engine.renderer, engine.scene, engine.farScene));
  const store = await new AssetStore().load((p) => {
    loading.querySelector('.bar > i').style.width = Math.round(p * 100) + '%';
    loading.querySelector('.txt').textContent = `${tr('Đang tải')} ${Math.round(p * 100)}%`;
  });
  await gpu;
  const chung = new Fighter(engine.scene, store, 'chung'), hong = new Fighter(engine.scene, store, 'hong');
  const referee = new Referee(engine.scene, store), medics = new Medics(engine.scene, store), ceremony = new Ceremony({ scene: engine.scene, camera: engine.camera, store, rig, arena, chung, hong });
  const bag = new Bag(engine.scene), coach = makeCoach(engine.scene, store), escort = new Escort({ scene: engine.scene, store, coach }), backstage = new Backstage({ coach, rig, arena, bag, referee, chung, hong });
  const hud = new Hud(root, { onPause: () => pause(), onSkip: () => skip() });
  const fx = new CombatFX(engine.scene, engine.camera, rig, hud);
  const training = new Training({
    hud,
    onDone: (i) => { if (mode.camp) return finish(); if (!mode.first && !settings.lessons.includes(i)) { setSetting('lessons', [...settings.lessons, i]); mode.gold = purse.add(purse.LESSON); } overT = 1.6; },
  });
  const combat = new Combat({ fx, hud, onEvent: (e) => { react(e); if (mode.type === 'story' && backstage.solo && /^(hit|jam|push)$/.test(e.type)) bag.hit(e.move, chung); if (mode.type === 'train') training.onEvent(e); if (mode.lesson === FREE && /^(hit|jam|push)$/.test(e.type)) bag.hit(e.move, chung); if (mode.camp === 'paddle' && e.type === 'hit') gym.hit(); } });
  /** Tập tới cùng một buổi trước giải. */
  const finish = () => { career.drilled(); overT = 1.6; };

  const ahead = new Ahead(combat);
  const intro = new Intro({ rig, hud, arena, referee, escort, chung, hong, onEnd: (atMarks) => { combat.enterReady(atMarks); showPads(); } });
  const weighin = new WeighIn({ scene: engine.scene, rig, coach, referee, ceremony });
  const gym = new Gym({ scene: engine.scene, store, coach, rig, hud, referee, chung, hong, onDone: finish, onLeg: (n) => hud.callout(tr('%s kg', sign((JOBS.run[1] / LEGS) * n)), 'chung') });
  const skip = () => { if (mode.camp) return overT < 0 && menu.act('career'); if (mode.first && mode.type === 'train') return menu.act('quit'); intro.skip(); combat.skipRest(); if (medics.on && medics.t > 1.5 && overT < 99) overT = Math.min(overT, 0); }; // cảnh khiêng cáng: chờ báo kết quả xong mới cho bỏ qua

  const kb = new Keyboard(), player = new PlayerInput(kb), touch = new TouchPad(root);
  hud.onLesson = (l) => touch.hint(l?.btn, l?.head, l?.fwd, l?.back);
  const ai = new AIController(hong), demo = new AIController(chung);

  let corner = null, mode = { type: 'demo' }, paused = false, overT = -1, overAll = 0, acc = 0; // overT: giây còn lại của đoạn sau khi trận xong, overAll: cả đoạn
  let wait = null; // trận online: còn chờ đối thủ và chờ chính mình bao nhiêu giây; `join`: vừa mở lại game, đang diễn lại phần đã đấu
  let booted = false, net = null, side = 'chung', cardT = 0; // đường nối trận online, mình là bên nào (CHUNG luôn đứng bên trái), giờ hiện bảng tên
  const toward = () => (side === 'hong' ? -1 : 1), bot = () => (side === 'hong' ? demo : ai); // phía đối thủ trên màn hình, máy đấu với mình

  /** Gương mặt của hai bên: mình mang mặt đã chọn, đối thủ theo tên và quốc gia, cùng giới. `foe`: [tên, mã nước, mặt họ tự chọn, đồ họ mặc]. `units`: chữ sau áo [CHUNG, HONG]. */
  function faces(foe, units = [myUnit(), 'KOR']) {
    const me = mine(settings.look), him = foe[2] in FACES ? mine(foe[2]) : look(foe[0], foe[1], isWoman(me.who), me.who), l = side === 'chung' ? [me, him] : [him, me];
    me.wear = purse.wear(); him.wear = foe[3];
    if (!settings.unitOn) units = side === 'chung' ? ['', units[1]] : [units[0], ''];
    chung.look({ ...l[0], unit: units[0] }); hong.look({ ...l[1], unit: units[1] });
  }

  /** Trọng tài ra hiệu, khán giả phản ứng theo diễn biến. */
  function react(e) {
    corner?.on(e, combat.match.current.time, combat.f[side === 'chung' ? 'hong' : 'chung'].linked);
    if (corner && e.type === 'round') { if (combat.match.phase === 'rest') hud.corner(corner.tip({ win: e.side === side, next: combat.match.round, gas: combat.f[side].gas })); corner.round(); }
    if (e.type === 'hit') e.points && arena.cheer(e.move.zone === 'head' || e.move.spin ? 1 : 0.45);
    else if (e.type === 'dodge' && e.perfect) arena.cheer(0.5);
    else if (e.type === 'shijak' || e.type === 'kyesok') { referee.signal('shijak'); if (e.type === 'shijak') arena.cheer(0.8); if (mode.type === 'ai') bot().reset(); if (mode.type === 'demo') { ai.reset(); demo.reset(); } } // reset đặt lại tốc độ đòn của võ sĩ đó
    else if (e.type === 'kalyeo') referee.signal('kalyeo');
    else if (e.type === 'gonggyeok') referee.signal('gonggyeok');
    else if (e.type === 'gamjeom') referee.signal(e.side, e.foul);
    else if (e.type === 'ko') {
      referee.signal('ko');
      touch.show(false);
      medics.start(combat.f[e.side], combat.f[combat.match.winner], engine.camera.position);
    } else if (e.type === 'round') {
      referee.signal('win' + e.side);
      arena.cheer(1);
      // nghỉ giữa hiệp: máy quay lướt chậm quanh hai người
      if (combat.match.phase === 'rest') { touch.show(false); rig.play((t) => ({ pos: [Math.sin(t * 0.12 - 0.5) * 6.4, 2.1, Math.cos(t * 0.12 - 0.5) * 6.4], look: [0, 1, 0], fov: 38 })); }
    } else if (e.type === 'ready') { referee.reset(); rig.play(null); hud.roundStats(null); showPads(); }
  }

  /** Cảnh y tế sau cú knock-out: cắt sang góc máy riêng, cáng đi khỏi thì trọng tài giơ tay người thắng. */
  function playMedics(dt) {
    const before = medics.t, past = (t) => before < t && medics.t >= t;
    medics.update(dt);
    if (past(0.95)) rig.play(medics.shot());
    if (past(1.5)) hud.canSkip(true);
    if (past(9.6)) referee.signal('win' + combat.match.winner);
  }

  /** Sau menu là hai võ sĩ máy đấu biểu diễn, không tiếng, không điểm. */
  function startDemo() {
    if (intro.on) intro.stop();
    medics.stop(); backstage.stop(); weighin.stop(); gym.stop(); arena.night(false); corner = null;
    ceremony.stop(); referee.root.visible = true; if (mode.type === 'me') { chung.wearHelmet(true); chung.perform(null); }
    leaveNet();
    mode = { type: 'demo' };
    rig.play(null);
    paused = false; overT = -1;
    hud.lesson(null); hud.show(false);
    touch.show(false);
    chung.ring.visible = hong.ring.visible = false;
    setBag(false);
    fx.buzzSides = []; sfx.hush();
    combat.reset({ chung, hong }, { training: true });
    chung.auto = hong.auto = false;
    ai.setDifficulty('normal'); demo.setDifficulty('normal');
    if (booted) faces([String(Math.random()), '']);
  }

  /** Lễ trao huy chương của một giải vừa xong. @param {object} a xem fillAward */
  function award(a) {
    startDemo();
    mode = { type: 'award' };
    arena.dress('violet');
    sfx.muted = false; sfx.play();
    referee.root.visible = false;
    const { n, place } = fillAward(menu, a);
    ceremony.start(n, place, a.rows.map((r) => r.flag), a.rows.map((r) => ({ ...(r.me ? mine(settings.look) : look(r.name, r.code, isWoman(settings.look), settings.look)), unit: r.me && !settings.unitOn ? '' : r.unit ?? (r.me ? myUnit() : shortName(r.name)), wear: r.me ? purse.wear() : undefined })), !!a.rows[0]?.me);
  }

  /** Trang Nhân vật: mình đứng một mình giữa sân, mũ cầm tay, lệch về nửa phải màn hình. `turn`: xoay bao nhiêu (radian), 0 = nhìn mặt, π = xem chữ sau lưng. */
  const me3 = { turn: 0, now: 0, t: 0 };
  function showMe(on) {
    if (!on) { if (mode.type === 'me') startDemo(); return; }
    if (mode.type !== 'me') {
      startDemo();
      mode = { type: 'me' };
      referee.root.visible = hong.root.visible = false;
      chung.wearHelmet(false); chung.perform('attention');
      Object.assign(me3, { turn: 0, now: 0.9, t: 0 });
      rig.play((t) => {
        me3.now += (me3.turn - me3.now) * (1 - Math.exp(-7 * (t - me3.t))); me3.t = t;
        const p = chung.root.position, a = chung.yaw - 0.3 + me3.now, s = Math.sin(a), c = Math.cos(a), side3 = -0.6 * engine.camera.aspect;
        return { pos: [p.x + s * 4.1 + c * side3, 1.25, p.z + c * 4.1 - s * side3], look: [p.x + c * side3, 1.0, p.z - s * side3], fov: 32 };
      });
    }
    chung.look({ ...mine(settings.look), unit: myPrint(), wear: purse.wear() });
  }

  /** Một cảnh của cốt truyện. `cast`: chữ sau áo mình; kình địch [tên, mã nước, chữ sau áo]. */
  function stage(sc, cast) {
    startDemo();
    mode = { type: 'story' };
    sfx.muted = false; sfx.play();
    const rival = (c) => c && { ...look(c[0], c[1], isWoman(settings.look), settings.look), unit: c[2] }, me = { ...mine(settings.look), unit: settings.unitOn ? cast.me : '', wear: purse.wear() };
    if (sc.set === 'scale') return weighin.start(sc, { me, foe: rival(cast.foe), next: rival(cast.next) });
    backstage.start(sc, { me, home: rival(cast.home), away: rival(cast.away) });
    if (backstage.solo) { training.start(FREE, hong); hud.lesson(null); chung.tempo = hong.tempo = 1; }
  }

  /** Chế độ Đá bao: cái bao đứng thay đối thủ, không có trọng tài. */
  function setBag(on) {
    bag.show(on, hong);
    hong.root.visible = !on;
    if (on) referee.root.visible = hong.ring.visible = false;
  }

  /** Mình là bên nào. Giáp đỏ đứng bên phải nên có vòng dưới chân cho khỏi nhầm. */
  function setSide(s) { side = s; touch.toward = toward(); fx.buzzSides = [s]; const h = HITS[purse.using('hit')]; fx.look = h[1] ? h : null; }

  function leaveNet() { mute(false); if (net && mode.online) measured('quit'); net = null; setSide('chung'); cardT = 0; lobby?.end(); hud.online(false); combat.rng = Math.random; RULES.roundDuration = settings.roundSeconds; RULES.roundsToWin = 2; }

  function showPads() { if (mode.type === 'train' || (isTouchDevice() && !/^(demo|me)$/.test(mode.type))) touch.show(true, mode.camp === 'run'); }

  function startMatch(m) {
    leaveNet();
    medics.stop(); backstage.stop(); weighin.stop(); gym.stop();
    arena.night(!!m.story);
    ceremony.stop(); referee.root.visible = true;
    sfx.muted = false; sfx.play();
    if (isTouchDevice()) enterImmersive();
    mode = menu.mode = m; paused = false; overT = -1; acc = 0;
    const spar = m.camp === 'spar';
    if (m.first && m.type === 'ai') RULES.roundDuration = 30;
    if (spar) { RULES.roundDuration = 45; RULES.roundsToWin = 1; combat.rng = () => 0.999; } // đánh tập: một hiệp ngắn, không ai bị đá ngã
    hud.clear(); hud.lesson(null); hud.show(true); hud.guide(!!m.camp || (!!m.first && m.type === 'train'));
    arena.dress(m.difficulty === 'hard' || m.career?.late || BIG.includes(m.career?.id) ? 'violet' : m.career ? 'blue' : purse.using('mat'));
    const c = m.career;
    if (c) setSide(c.side);
    corner = c ? new Corner(c.side) : null;
    const title = c ? c.title : m.first ? tr('TRẬN THỬ · thắng 2/3 hiệp') : m.type === 'ai' ? `${tr('Đấu máy')} · ${tr(AI_PRESETS[m.difficulty].label)}` : '';
    menu.screens.pause.querySelector('[data-act="restart"]').hidden = !!c || !!m.camp;
    const from = Object.keys(IOC)[Math.floor(Math.random() * Object.keys(IOC).length)], units = c ? [c.chung[4], c.hong[4]] : [myUnit(), IOC[from]]; // máy ngoài giải: một nước bất kỳ
    if (c) hud.names(...[c.chung, c.hong].map((n) => `${n[3]} ${n[0]}`.trim()), side, units); else hud.names(settings.name || tr('BẠN'), m.type === 'ai' ? tr('MÁY') : 'HONG', side, units);
    faces(c ? c.foe : [String(Math.random()), from], units);
    touch.show(false);
    if (m.type === 'train') showPads();
    if (intro.on) intro.stop();
    rig.play(null);
    kb.drain(); player.reset();
    chung.tempo = hong.tempo = chung.daze = hong.daze = 1;
    combat.reset({ chung, hong }, { training: m.type === 'train', intro: m.type !== 'train' && !spar, gap: c?.late ? 0 : undefined });
    chung.auto = side === 'chung'; hong.auto = side === 'hong';
    if (c) (side === 'chung' ? chung : hong).daze = c.daze ?? 1;
    if (m.type !== 'train' && !spar) intro.start({ title, mine: side, chung: c ? c.chung : [settings.name || tr('BẠN'), tr('%s · Giáp xanh (Chung)', units[0]), '', flagOf(settings.unit || (settings.name ? '' : 'VIE')), units[0]], hong: c ? c.hong : [tr('MÁY'), tr('%s · Giáp đỏ (Hong)', units[1]), '', flagOf(units[1]), units[1]] });
    if (m.type === 'ai') bot().setDifficulty(c ? presetFor(c.level) : m.difficulty);
    if (m.camp === 'paddle') hong.x = chung.x + REACH; // thầy đứng sẵn vừa tầm đá
    if (m.type === 'train' && m.camp !== 'run') { training.start(m.lesson, hong, m.camp ? [PADDLE] : m.first ? FIRST : LESSONS); if (m.first && !m.lesson) hud.toast(tr('Tập nhanh 3 bước rồi vào trận thử nhé')); }
    chung.ring.visible = m.type === 'train' || m.difficulty === 'easy';
    hong.ring.visible = m.type === 'train' || side === 'hong';
    setBag(m.lesson === FREE);
    if (m.camp) { gym.start(m.camp, mine(settings.look)); hud.canSkip(true); }
  }

  /** Trận online do máy chủ ghép. `link` = đường nối sang máy kia, null nếu đối thủ là máy. */
  function startOnline(m, link, back = false) {
    sfx.muted = false; sfx.play();
    if (intro.on) intro.stop();
    medics.stop(); backstage.stop(); weighin.stop(); gym.stop(); arena.night(false); corner = null;
    ceremony.stop(); referee.root.visible = true;
    mode = { type: m.bot ? 'ai' : 'net', online: m };
    net = link; setSide(m.side); wait = { foe: GRACE, me: GRACE, join: back && { t: 0, ask: 0 } };
    arena.dress(m.late ? 'violet' : purse.using('mat')); hud.guide(false);
    paused = false; overT = -1; acc = 0; cardT = CARD;
    hud.clear(); hud.lesson(null); hud.online(true); hud.show(true);
    touch.show(false);
    kb.drain(); player.reset();
    RULES.roundDuration = m.secs;
    let s = m.seed; // số ngẫu nhiên duy nhất trong trận (hoà mọi mặt) phải giống nhau ở hai máy
    combat.rng = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    chung.tempo = hong.tempo = chung.daze = hong.daze = 1;
    combat.reset({ chung, hong }, { intro: true, gap: m.gap ?? (m.late ? 0 : undefined) }); // giải của nhóm bạn: chủ giải chọn
    chung.auto = true; hong.auto = !m.bot;
    if (m.bot) ai.setDifficulty(presetFor(m.names.chung.pts));
    chung.ring.visible = false; hong.ring.visible = side === 'hong';
    setBag(false);
    const { chung: a, hong: b } = m.names, title = m.title ? esc(m.title) : m.ranked ? tr('ĐẤU XẾP HẠNG') : tr('ĐẤU GIAO HỮU'), units = [a, b].map(unitOf), card = (n) => [n.name, `${unitOf(n)} · ${rankIcon(n.pts)} ${rankFor(n.pts).name} · ${n.pts}`];
    hud.names(a.name, b.name, side, units);
    const foe = side === 'chung' ? b : a; faces([foe.name, '', foe.look, foe.wear], [a, b].map(printOf));
    hud.versus({ title, chung: card(a), hong: card(b) });
    if (back) { cardT = 0; hud.versus(null); mute(true); combat.enterReady(); return menu.show(null); }
    rig.play((t) => ({ pos: [-1.6 + t * 0.35, 1.9, 6.6 - t * 0.35], look: [0, 1.05, 0], fov: 40 }));
    arena.cheer(1);
    menu.show(null);
  }

  /** Diễn lại phần đã đấu thì tắt tiếng, chữ, tia lửa. */
  const loud = { fx: combat.fx, hud: combat.hud, sfx: combat.sfx, onEvent: combat.onEvent };
  const mute = (b) => Object.assign(combat, b ? { fx: quiet, hud: quiet, sfx: quiet, onEvent: () => {} } : loud);
  /** Gửi số liệu mạng của trận, một lần. */
  function measured(end) {
    if (!net || net.told) return;
    net.told = true;
    lobby.stats({ t: 'stats', match: mode.online.id, side, d: net.meter.done(net, end, { app: `web ${isTouchDevice() ? 'touch' : 'desktop'}`, away: (GRACE - wait.foe) * 1000 }) });
  }

  /** Trận online dừng giữa chừng. `win` = null: huỷ trận. */
  function stopOnline(win, reason) {
    mute(false); measured(win === null ? 'void' : win ? 'left' : 'lost');
    const info = { side: mode.online.side, room: !mode.online.ranked, cup: !!mode.online.title, foe: lobby.foe };
    net = null; cardT = 0;
    paused = true;
    touch.show(false); hud.show(false);
    menu.stopped(win, reason, info);
  }

  /** Máy chủ đã chốt kết quả. */
  function rated(r) {
    if (combat.match.phase !== 'over' && (menu.current !== 'result' || r.win === null)) stopOnline(r.win, r.left && r.win ? tr('Đối thủ đã rời trận') : '');
    if (r.win && r.ranked) r.gold = purse.won('online');
    menu.points(ratedPts = r.win !== null && r.ranked ? r : '');
  }
  let ratedPts = null;

  function pause() {
    if (mode.online) { // không dừng được trận online, chỉ hỏi có muốn rời không
      if (overT < 0 && !paused && menu.current !== 'leave') menu.show('leave');
      return;
    }
    if (paused || /^(demo|award|story|me)$/.test(mode.type) || combat.match.phase === 'over' || overT >= 0) return;
    paused = true;
    menu.show('pause');
  }
  function resume() { paused = false; kb.drain(); touch.reset(); }

  let lobby = null;
  const menu = new Menu(root, { onMe: showMe, onTurn: (by) => { me3.turn = by === null ? 0 : by === undefined ? (Math.cos(me3.turn) > 0 ? Math.PI : 0) : me3.turn + by; }, onStart: startMatch, onResume: resume, onMenu: startDemo, onFirst: () => { menu.show(null); startMatch({ type: 'train', lesson: 0, first: true }); }, onAct: (act, data) => { if (ceremony.on || (act === 'career' && (mode.type === 'train' || mode.camp))) startDemo(); return career.act(act, data) || !!lobby?.act(act, data); } });
  const career = new CareerScreens({ menu, onHome: startDemo, onAward: award, onStage: stage, onLine: (i) => (weighin.on ? weighin : backstage).line(i), onRush: () => weighin.rush() });
  addEventListener('keydown', (e) => {
    if (e.code === 'Escape') { if (menu.current === 'leave') menu.act('stay'); else if (mode.online || !paused) pause(); else { menu.show(null); resume(); } }
    if (e.code === 'Enter' && !paused && !mode.online && !mode.first) skip();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !mode.online) pause(); });
  addEventListener('resize', () => { if (isPortraitTouch() && !mode.online) pause(); });
  onSettings((s) => { engine.setQuality(s.quality); engine.cap = s.fps; });

  /** Gộp bàn phím/tay cầm với cảm ứng. */
  const merge = (a, b) => ({ axis: a.axis || b.axis, side: a.side || b.side, step: a.step || b.step, block: a.block || b.block, attack: a.attack || b.attack, head: a.attack ? a.head : b.head });
  const once = (it) => ({ ...it, step: 0, attack: null });

  /** Một khung hình của trận đấu với người: chạy khi đã có nút của cả hai. */
  function runNet(dt, me) {
    if (combat.match.phase === 'over') { net.flush(); return void (acc += dt); } // ngã ngũ rồi thì tự diễn nốt, không cần nút của ai
    if (cardT > 0) return net.flush();
    const step = (mine, theirs) => combat.update(STEP, side === 'hong' ? { chung: theirs, hong: mine } : { chung: mine, hong: theirs }), hash = () => stateHash(combat), { join } = wait;
    if (join) {
      join.t += dt;
      if (Math.floor(join.t) > join.said || join.said === undefined) { join.said = Math.floor(join.t); hud.toast(tr('Đang vào lại trận…')); }
      if (net.past === undefined) {
        if (join.t > GRACE) return stopOnline(null, tr('Bạn bị mất kết nối'));
        if (join.t >= join.ask) { join.ask += 4; lobby.online.say({ t: 'sync', d: { ask: 1 } }); }
      } else if (net.replay(30, step, hash)) { mute(false); wait.join = null; touch.show(true); net.meter.d.back++; net.meter.note('back'); }
      return;
    }
    net.update(dt, me, step, hash);
    net.meter.frame(net, lobby.online.way);
    if (combat.match.phase === 'over') acc += net.lead; // hình đang đi trước: chạy bù cho khỏi giật lùi
    if (net.desync) { lobby.report(true); return stopOnline(null, tr('Lỗi kết nối')); } // cả hai cùng báo thắng → máy chủ huỷ trận
    if (net.silent < 900) return;
    const { sure } = lobby.online; // máy chủ không trả lời mình thì lỗi ở mạng của mình, đừng báo thắng
    if (sure) wait.foe -= dt; else wait.me -= dt;
    if (wait.foe <= 0) { lobby.report(true); stopOnline(true, tr('Đối thủ mất kết nối')); }
    else if (wait.me <= 0) stopOnline(null, tr('Bạn bị mất kết nối'));
    else hud.toast(net.silent < 2500 ? tr('Mạng chậm, đang chờ đối thủ') : sure ? tr('Đối thủ rớt mạng, chờ %d giây', Math.ceil(wait.foe)) : tr('Bạn rớt mạng, đang nối lại, còn %d giây', Math.ceil(wait.me)));
  }

  /** Nhạc và khán đài theo cảnh: vào sân thì to, lúc chào thì lặng, đang đấu thì nhỏ và đục, nghỉ giữa hiệp thì to lại. */
  function soundtrack() {
    const ph = combat.match.phase;
    sfx.stadium.update(paused || mode.type === 'story' || mode.story ? 'pause' : ceremony.on ? 'award' : cardT > 0 || (intro.on && !intro.hush) ? 'intro' : intro.on ? 'hush' : ph === 'rest' || ph === 'over' ? 'rest' : 'fight', arena.level, settings.music / 100);
  }

  /** Xong một buổi tập trước giải. */
  function trained(win) { paused = true; touch.show(false); hud.show(false); menu.trained(...career.trained(win)); }

  engine.onUpdate((dt) => {
    soundtrack();
    engine.renderer.toneMappingExposure = mode.type === 'demo' || mode.type === 'me' ? 1.2 : 1; // sân sau sảnh sáng lên cho hợp giao diện
    fx.update(dt);
    if (gym.on === 'run' && !paused) { // buổi chạy bộ không có trận nào đang chạy
      gym.update(dt, merge(player.read(dt, kb.drain(), 1), touch.read()));
      if (overT >= 0 && (overT -= dt) < 0) trained(true);
    }
    if (ceremony.on || weighin.on || gym.on === 'run') {
      if (ceremony.on) ceremony.update(dt); else if (weighin.on) weighin.update(dt);
      rig.update(chung.root.position, hong.root.position, dt);
      engine.focus = engine.camera.position.distanceTo(rig.target);
      return arena.update(dt, engine.camera);
    }
    if (cardT > 0 && (cardT -= dt) <= 0) { if (net && !net.heard && net.silent < SILENT) cardT = 0.1; else { hud.versus(null); combat.enterReady(); } }
    if (!paused) {
      const events = kb.drain();
      let me = /^(demo|story|me)$/.test(mode.type) ? null : merge(player.read(dt, events, toward()), touch.read());
      if (me) touch.label(chung.gapTo(hong), me);
      if (menu.current === 'leave') me = NO_INTENT;
      if (net) runNet(dt, me);
      else if (cardT <= 0) acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        combat.update(STEP, {
          chung: net || mode.type === 'me' ? NO_INTENT : mode.type === 'story' ? backstage.intent(STEP) : (side === 'chung' && me) || demo.update(STEP, hong),
          hong: net || mode.type === 'me' ? NO_INTENT : mode.type === 'story' && !backstage.solo ? NO_INTENT : side === 'hong' ? me : mode.type === 'train' || mode.type === 'story' ? training.update(STEP, chung) : ai.update(STEP, chung),
        });
        if (me) me = once(me);
      }
      // màn hình 120Hz+: khung không có bước mô phỏng nào vẫn phải nhớ nút bấm
      if (net) { /* Lockstep tự nhớ */ } else if (me?.attack) combat.f[side].buffer({ attack: me.attack, head: me.head }); else if (me?.step) combat.f[side].buffer({ step: me.step });
      intro.update(dt);
      const lead = combat.match.phase === 'fight' ? Math.min(STEP, net ? net.acc : acc) : 0;
      const guess = net && cardT <= 0 && combat.match.phase !== 'over'; // hình đi trước trận thật cho kịp tay
      if (guess) ahead.play(net, side);
      chung.render(dt, hong, lead);
      hong.render(dt, chung, lead);
      bag.update(dt);
      for (const f of [chung, hong]) { const hit = f.state === 'down' && f.t >= THUD; if (hit && !f.floored) { fx.shake(0.45); sfx.boom(0.3); } f.floored = hit; } // lưng chạm thảm
      if (guess) ahead.back();
      intro.draw(dt);
      if (medics.on) playMedics(dt);
      if (backstage.on) backstage.update(dt); else if (gym.on) gym.update(dt, null, training.high, training.out); else referee.update(dt, chung, hong, combat.count);
      if (mode.type === 'ai' || mode.type === 'net') { hud.sync(combat.match); hud.stamina(combat.f); const r = combat.match.phase === 'rest' ? combat.match.rounds.at(-1) : combat.match.current; const [ev, st] = mode.career?.board ?? ['TAEKWONDO']; arena.score([ev, `${st ? st + ' · ' : ''}${tr('HIỆP %d', r.index)}`]); }

      // chờ một giây cho máy kia chạy nốt rồi mới báo, vì báo xong là máy chủ thôi chuyển nút
      if (mode.online && overT >= 0 && overT < overAll - 1) { const w = roundsWon(combat.match); lobby.report(combat.match.winner === mode.online.side, [w.chung, w.hong]); measured(combat.match.winner === mode.online.side ? 'win' : 'loss'); }
      if (overT < 0 && combat.match.phase === 'over') { overT = overAll = combat.match.ko ? MEDIC_TIME : 4.6; ratedPts = null; if (menu.current === 'leave') menu.show(null); if (mode.camp) { if (combat.match.winner === side) career.drilled(); } else if (mode.career) career.report(combat.match.winner === side, roundsWon(combat.match), corner.worst(), combat.match.rounds); }
      else if (overT >= 0 && (overT -= dt) < 0) {
        if (mode.first && mode.type === 'train') {
          if (FIRST[mode.lesson + 1]) return startMatch({ ...mode, lesson: mode.lesson + 1 });
          setSetting('met', true);
          return startMatch({ type: 'ai', difficulty: 'easy', first: true });
        }
        if (mode.camp) return trained(mode.type === 'train' || combat.match.winner === side);
        touch.show(false);
        hud.show(false);
        if (mode.type === 'train') { paused = true; menu.passed(mode.lesson, mode.gold); }
        else { overT = 1e9; menu.result(combat.match, mode.career ? { career: true, trial: mode.career.trial, side } : mode.online && { side: mode.online.side, room: !mode.online.ranked, cup: !!mode.online.title, foe: lobby.foe }, !mode.online && combat.match.winner === side ? purse.won(mode.difficulty) : 0, { chung: hud.el.name.chung.textContent, hong: hud.el.name.hong.textContent }); if (ratedPts !== null) menu.points(ratedPts); }
      }
    }
    rig.update(chung.root.position, hong.root.position, dt);
    engine.focus = engine.camera.position.distanceTo(rig.target);
    arena.update(dt, engine.camera);
  });

  startDemo();
  // dịch sẵn shader của những thứ chưa hiện ra (mũ cầm tay, tóc, vòng nhịp) ngay lúc đang tải, khỏi khựng khi vào trận
  for (const f of [chung, hong]) { f.wearHelmet(false); f.ring.visible = true; }
  medics.show(true); ceremony.show(true); gym.show(true); weighin.show(true); bag.show(true); escort.show(true); arena.entrance(1); for (const m of escort.puffs) m.visible = true;
  engine.render();
  medics.show(false); ceremony.show(false); gym.show(false); weighin.show(false); bag.show(false); escort.show(false); arena.entrance();
  for (const f of [chung, hong]) { f.wearHelmet(true); f.ring.visible = false; }
  menu.show('main');
  engine.idle = () => mode.type === 'demo' && !!menu.current && menu.screens[menu.current].classList.contains('page');
  if (SERVER) lobby = new Lobby({ menu, onMatch: startOnline, onRated: rated, onCheck: () => { if (net && combat.match.phase !== 'over') lobby.playing(); }, onRejoin: () => mode.type === 'demo', onKicked: startDemo, onLeave: startDemo, onAward: award, onGesture: () => { if (isTouchDevice()) enterImmersive(); } });
  engine.start();
  loading.classList.add('hidden');
  booted = true;
  onSettings(() => { if (mode.type === 'demo' && (side === 'chung' ? chung : hong).want !== mine(settings.look).who) faces([String(Math.random()), '']); });
  if (import.meta.env.DEV) window.__game = { sfx, intro, engine, rig, chung, hong, ai, fx, arena, referee, medics, ceremony, award, combat, training, menu, career, backstage, weighin, gym, stage, startMatch, touch, get lobby() { return lobby; }, get net() { return net; }, get mode() { return mode; } };
}

boot().catch((e) => {
  console.error(e);
  loading.querySelector('.txt').textContent = tr('Không tải được game. Kiểm tra mạng rồi mở lại trang.');
});
