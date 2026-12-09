import * as L from './logic.js';
import { createWorld, lookTier, nextLookLevel, LOOK_NAMES, LOOK_STEP } from './world.js';
import { createHud } from './hud.js';

const params = new URLSearchParams(location.search);
const demo = !!params.get('demo'), looks = !!params.get('looks');
const persist = !demo && !looks && !params.get('nosave');
const testKey = /^\w{1,20}$/.test(params.get('key') || '') ? params.get('key') : '';
const KEY = testKey ? 'stadtTycoon3dTest_' + testKey : L.SAVE_KEY, BACKUP = KEY + '_backup';
const tabId = Math.random().toString(36).slice(2) + Date.now().toString(36);

let storageOk = false;
if (persist) {
  try { localStorage.setItem(KEY + '_probe', '1'); localStorage.removeItem(KEY + '_probe'); storageOk = true; } catch { storageOk = false; }
}
let canSave = persist && storageOk;

function testState() {
  const st = L.createState();
  st.districts = 4; st.money = 1e12;
  if (demo) {
    st.ads = 6;
    [120, 80, 55, 40, 30, 26, 20, 12, 10, 3, 2, 1].forEach((l, i) => { st.shops[i].level = l; st.shops[i].staff = 1 + (i % 5); });
  } else {
    for (let i = 0; i < 12; i++) { const l = i < 11 ? Math.max(1, i * 10) : 0; st.shops[i].level = l; st.shops[i].staff = l ? 1 + (i % 3) : 0; }
  }
  return st;
}

let savedRaw = null, corrupt = false, loaded = null;
function readSave() {
  const raw = localStorage.getItem(KEY);
  savedRaw = raw;
  if (raw == null) return null;
  const st = L.deserialize(raw);
  if (!st) {
    corrupt = true;
    try { localStorage.setItem(BACKUP, raw); } catch { canSave = false; }
  }
  return st;
}
let state;
if (demo || looks) state = testState();
else {
  if (canSave) { try { loaded = readSave(); } catch { loaded = null; } }
  state = loaded || L.createState();
}

const canvas = document.getElementById('scene');
let world, hud, suspended = false, owner = !canSave;

const blocked = () => suspended || !hud || hud.modalOpen;
const hooks = {
  arrive: i => L.arrive(state, i),
  tapShop: i => {
    if (blocked()) return;
    const r = L.tapShop(state, i);
    if (r.boosted) world.feedback('boost', i);
    else if (r.tip > 0) world.feedback('tip', i);
    hud.onShopTap(i);
  },
  tapLot: i => { if (!blocked()) hud.openLot(i); },
  tapDistrict: d => { if (!blocked()) hud.openDistrict(d); },
  tapEmpty: () => { if (!blocked()) hud.closeCard(); }
};

function fatal(msg) {
  const el = document.getElementById('fatal');
  el.innerHTML = '<div><h1>3D-Ansicht nicht verfügbar</h1><p></p></div>';
  el.querySelector('p').textContent = msg;
  el.hidden = false;
  canvas.style.display = 'none';
}

try {
  world = createWorld(canvas, L, hooks);
} catch (e) {
  fatal(e && e.message ? e.message : 'Die 3D-Stadt konnte nicht gestartet werden.');
  throw e;
}
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); hud?.toast('Grafik wird neu geladen …'); });

// ---------- Speichern / mehrere Tabs ----------
let saveFailed = false;
function ownsSave() {
  if (!canSave || !owner || suspended) return false;
  try {
    if (localStorage.getItem(KEY) !== savedRaw) { suspend(); return false; }
  } catch { }
  return true;
}
function save() {
  if (!ownsSave()) return false;
  try {
    state.lastSaved = Date.now();
    const raw = L.serialize(state);
    localStorage.setItem(KEY, raw);
    savedRaw = raw;
    saveFailed = false;
    return true;
  } catch {
    if (!saveFailed) hud.toast('Speichern nicht möglich – Fortschritt geht beim Schließen verloren.', '', 4000);
    saveFailed = true;
    return false;
  }
}

const bc = canSave && typeof BroadcastChannel === 'function' ? new BroadcastChannel('stadtTycoon3d' + (testKey ? '_' + testKey : '')) : null;
let takeoverDone = null;
function suspend() {
  if (suspended) return;
  suspended = true; owner = false;
  hud.closeCard();
  hud.clearDialogs();
  hud.dialog({
    title: 'Spiel ist in einem anderen Tab geöffnet',
    body: '<p>Damit sich die Spielstände nicht gegenseitig überschreiben, ist das Spiel hier pausiert.</p><p>Du kannst hier weiterspielen – der andere Tab pausiert dann.</p>',
    buttons: [{ label: 'Hier weiterspielen', kind: 'primary', id: 'takeoverBtn', action: takeover }],
    sticky: true
  });
}
function takeover() {
  if (!bc) return resume();
  bc.postMessage({ t: 'takeover', from: tabId });
  const t = setTimeout(resume, 500);
  takeoverDone = () => { clearTimeout(t); resume(); };
}
function resume() {
  takeoverDone = null;
  let st = null;
  try { st = readSave(); } catch { st = null; }
  if (st) L.applyOffline(st, Math.max(0, (Date.now() - st.lastSaved) / 1000));
  state = st || state;
  suspended = false; owner = true;
  world.sync(state);
  hud.reset();
  resetClock();
  save();
}
if (bc) {
  bc.onmessage = e => {
    const m = e.data || {};
    if (m.from === tabId) return;
    if (m.t === 'hello' && owner && !suspended) bc.postMessage({ t: 'here', from: tabId, to: m.from });
    else if (m.t === 'here' && m.to === tabId && !owner && !suspended) suspend();
    else if (m.t === 'takeover') {
      if (owner && !suspended) save();
      if (!suspended) suspend();
      bc.postMessage({ t: 'released', from: tabId, to: m.from });
    } else if (m.t === 'released' && m.to === tabId) takeoverDone?.();
  };
}
addEventListener('storage', e => { if ((e.key === KEY || e.key === null) && owner && !suspended) ownsSave(); });

// ---------- HUD ----------
let firstRun = !loaded && !demo && !looks;
hud = createHud({
  L, world,
  look: { lookTier, nextLookLevel, LOOK_NAMES, LOOK_STEP },
  get state() { return state; },
  canAct: () => !suspended,
  openMenu,
  changed() { }
});

function openMenu() {
  const note = !persist ? 'Testmodus: Dieser Spielstand wird nicht gespeichert.' : canSave ? 'Dein Spielstand wird nur lokal in diesem Browser gespeichert (automatisch alle 5 Sekunden). Es werden keine Daten gesendet.' : 'Speichern ist in diesem Browser nicht möglich (z. B. privater Modus). Der Fortschritt geht beim Schließen verloren.';
  hud.dialog({
    title: 'Stadt Tycoon 3D',
    body: `<ul><li><b>Antippen</b> = im Laden mitarbeiten oder Karte öffnen</li><li><b>Ziehen</b> = Karte verschieben</li><li><b>Zwei Finger</b> = zoomen und drehen</li><li><b>Grüne Pfeile</b> = Verbesserung bezahlbar</li></ul>
      <p>Insgesamt verdient: <b>${L.format(state.lifetime)} $</b></p><p class="note">${note}</p>`,
    buttons: [{ label: 'Zurücksetzen', kind: 'link', id: 'resetBtn', action: confirmReset }, { label: 'Weiter', kind: 'primary' }]
  });
}
function confirmReset() {
  hud.dialog({
    title: 'Spielstand zurücksetzen?',
    body: '<p>Alle Läden, Stadtteile und dein Geld gehen verloren. Das kann nicht rückgängig gemacht werden.</p>',
    buttons: [{ label: 'Abbrechen' }, { label: 'Zurücksetzen', kind: 'danger', id: 'resetConfirm', action: resetGame }]
  });
}
function resetGame() {
  state = L.createState();
  world.sync(state);
  hud.reset();
  world.focusDistrict(0);
  hud.showHint(0);
  save();
  hud.toast('Neues Spiel gestartet', 'good');
}

// ---------- Start-Hinweise ----------
if (persist && !storageOk) hud.dialog({ title: 'Speichern nicht möglich', body: '<p>Dein Browser erlaubt keinen lokalen Speicher (z. B. im privaten Modus). Du kannst trotzdem spielen, aber der Fortschritt geht beim Schließen verloren.</p>', buttons: [{ label: 'Verstanden', kind: 'primary' }] });
if (corrupt) hud.dialog({ title: 'Spielstand beschädigt', body: `<p>Der gespeicherte Spielstand konnte nicht gelesen werden. Es wurde ein neues Spiel gestartet.</p><p class="note">${canSave ? 'Der alte Stand wurde als Sicherung aufbewahrt.' : 'Der alte Stand bleibt unverändert; dieses Spiel wird nicht gespeichert.'}</p>`, buttons: [{ label: 'Neues Spiel', kind: 'primary' }] });
if (loaded) {
  const away = Math.max(0, (Date.now() - loaded.lastSaved) / 1000);
  const earned = L.applyOffline(state, away);
  if (away > 30 && earned > 0) welcome(away, earned);
}
function welcome(sec, earned) {
  hud.dialog({
    title: 'Willkommen zurück!',
    body: `<p>Du warst <b>${L.formatTime(Math.min(sec, L.OFFLINE_CAP))}</b> weg. Deine Läden haben weiterverkauft:</p><p class="big">+${L.format(earned)} $</p><p class="note">Ohne dich läuft alles mit halbem Tempo, höchstens ${L.OFFLINE_CAP / 3600} Stunden lang.</p>`,
    buttons: [{ label: 'Einsammeln', kind: 'primary', id: 'welcomeOk' }]
  });
}
if (firstRun) hud.showHint(0);

if (bc) {
  bc.postMessage({ t: 'hello', from: tabId });
  setTimeout(() => { if (!suspended && !owner) { owner = true; save(); } }, 350);
} else save();

// ---------- Spielschleife ----------
let lastT = performance.now(), lastWall = Date.now(), saveT = performance.now(), hiddenAt = 0;
function resetClock() { lastT = performance.now(); lastWall = Date.now(); }
function gap(sec) {
  if (suspended || (canSave && owner && !ownsSave())) return;
  const earned = L.applyOffline(state, sec);
  if (earned > 0) hud.toast(`Willkommen zurück! +${L.format(earned)} $ in ${L.formatTime(Math.min(sec, L.OFFLINE_CAP))}`, 'good', 3800);
}
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.max(0, (now - lastT) / 1000);
  const wall = Date.now(), wdt = (wall - lastWall) / 1000;
  lastT = now; lastWall = wall;
  if (Math.max(dt, wdt) > 10) { gap(Math.max(dt, wdt)); dt = 0; hiddenAt = 0; }
  const events = [];
  if (!suspended && dt > 0) {
    let rest = dt;
    while (rest > 1e-6) { const step = Math.min(rest, 0.25); for (const e of L.tick(state, step)) events.push(e); rest -= step; }
  }
  world.update(dt, state, events);
  hud.frame(Math.min(dt, 0.1));
  if (now - saveT > 5000) { saveT = now; save(); }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); save(); return; }
  if (hiddenAt) { const sec = (Date.now() - hiddenAt) / 1000; hiddenAt = 0; if (sec > 10) gap(sec); }
  resetClock();
});
addEventListener('pagehide', save);
requestAnimationFrame(frame);

window.__game = {
  get state() { return state; },
  set state(s) { state = s; world.sync(s); hud.reset(); },
  world, hud, L, save,
  reset: resetGame,
  get suspended() { return suspended; },
  get owner() { return owner; },
  persist, canSave: () => canSave
};
