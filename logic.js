// Stadt Tycoon 3D - Spiellogik (rein, ohne DOM). Version 2: Upgrade-Wege, Preise, Zufriedenheit, Projekte, Stadtfest.
export const SAVE_KEY = 'stadtTycoon3dSave_v2';
export const SAVE_VERSION = 2;
export const OFFLINE_CAP = 8 * 3600;          // Basis-Grenze (ohne Sparkasse)
export const OFFLINE_CAP_MAX = 12 * 3600;     // mit voll ausgebauter Sparkasse
export const OFFLINE_EFFICIENCY = 0.3;        // Basis-Effizienz (ohne Sparkasse)
export const OFFLINE_EFFICIENCY_MAX = 0.8;
export const MAX_STAFF = 5;
export const TRACK_MAX = 100;
export const PERK_STEP = 25;
export const MAX_LEVEL = 1 + 3 * TRACK_MAX;   // Gesamtstufe max. 301
export const WALK_TIME = 6;
export const ARRIVAL_MAX = 0.7;               // Zustrom-Obergrenze je Laden (Kunden/s)
export const MAX_MONEY = 1e300;
export const FEST_DURATION = 90;
export const FEST_COOLDOWN = 20 * 60;
export const FEST_BOOST = 2;                  // Zustrom x2 während des Fests
export const FEST_CAP = 1.3;                  // Zustrom-Obergrenze x1,3 während des Fests
export const FEST_INCOME_SECONDS = 30;          // Kosten = 30 s Einnahmen
export const FEST_VALUE = 1.5;                 // Festpreise: Verkaufswert x1,5 während des Fests
export const FEST_MIN_COST = 25;
export const TAP_COOLDOWN = 1;
export const TAP_WORK = 0.35;                 // Sekunden Arbeit je Antippen (x Mitarbeiter)
export const TIP_FACTOR = 0.05;
export const START_HAPPY = 0.75;

// Zustrom / Einwohner
const BASE_ARRIVAL = 0.24;
const POP_REF = 60;
const POP_EXP = 0.35;
const POP_PER_LEVEL = 0.5;
const SAT_K = 1.5;                            // Schärfe der Zustrom-Obergrenze (weich: Schaufenster/Günstig wirken länger)
// Zufriedenheit
export const HAPPY = { base: 0.6, drift: 0.004, sale: 0.0015, wait: 0.0012, reject: 0.015 };

export const SHOPS = [
  { id: 'lemon', name: 'Limonadenstand', district: 0, buildCost: 0, baseValue: 1, serviceTime: 3, color: '#f6c945', product: 'Limonade', demand: 1, costs: [4, 6, 7.5], staffBase: 30 },
  { id: 'bakery', name: 'Bäckerei', district: 0, buildCost: 81, baseValue: 5, serviceTime: 3, color: '#c8743a', product: 'Brezel', demand: 0.85, costs: [23, 16, 29], staffBase: 120 },
  { id: 'ice', name: 'Eisdiele', district: 0, buildCost: 1050, baseValue: 30, serviceTime: 3.5, color: '#ff8fc7', product: 'Eis', demand: 0.72, costs: [320, 250, 180], staffBase: 1400 },
  { id: 'pizza', name: 'Pizzeria', district: 1, buildCost: 7100, baseValue: 180, serviceTime: 4, color: '#e63b2e', product: 'Pizza', demand: 0.61, costs: [2000, 2600, 1400], staffBase: 1.1e4 },
  { id: 'flowers', name: 'Blumenladen', district: 1, buildCost: 6.9e4, baseValue: 1100, serviceTime: 4, color: '#4cc35a', product: 'Blumen', demand: 0.52, costs: [1.4e4, 2.5e4, 1.9e4], staffBase: 1e5 },
  { id: 'books', name: 'Buchladen', district: 1, buildCost: 6.4e5, baseValue: 6500, serviceTime: 4.5, color: '#8a5a2b', product: 'Buch', demand: 0.44, costs: [2.3e5, 1.3e5, 1.8e5], staffBase: 9.6e5 },
  { id: 'cinema', name: 'Kino', district: 2, buildCost: 6.1e6, baseValue: 3.9e4, serviceTime: 5, color: '#7b3fe4', product: 'Kinokarte', demand: 0.38, costs: [1.2e6, 1.7e6, 2.2e6], staffBase: 9.2e6 },
  { id: 'tech', name: 'Elektronikmarkt', district: 2, buildCost: 5.6e7, baseValue: 2.3e5, serviceTime: 5, color: '#1e90ff', product: 'Kopfhörer', demand: 0.32, costs: [1.6e7, 1.1e7, 2e7], staffBase: 8.4e7 },
  { id: 'gym', name: 'Fitnessstudio', district: 2, buildCost: 5.3e8, baseValue: 1.4e6, serviceTime: 5.5, color: '#ff7a00', product: 'Training', demand: 0.27, costs: [1.9e8, 1.5e8, 1.1e8], staffBase: 8e8 },
  { id: 'hotel', name: 'Hotel', district: 3, buildCost: 5.8e9, baseValue: 8.4e6, serviceTime: 6, color: '#00b3a4', product: 'Übernachtung', demand: 0.23, costs: [1.6e9, 2.1e9, 1.2e9], staffBase: 8.7e9 },
  { id: 'mall', name: 'Kaufhaus', district: 3, buildCost: 6.4e10, baseValue: 5e7, serviceTime: 6, color: '#e0218a', product: 'Einkaufstüte', demand: 0.2, costs: [1.3e10, 2.3e10, 1.8e10], staffBase: 9.6e10 },
  { id: 'space', name: 'Raumfahrt-Shop', district: 3, buildCost: 6.9e11, baseValue: 3e8, serviceTime: 7, color: '#2b3a8f', product: 'Raketenmodell', demand: 0.17, costs: [2.5e11, 1.4e11, 1.9e11], staffBase: 1e12 }
];

// req: Bedingungen für das Freischalten dieses Stadtteils
export const DISTRICTS = [
  { id: 0, name: 'Altstadt', unlockCost: 0, population: 60, shops: [0, 1, 2], req: null },
  { id: 1, name: 'Marktviertel', unlockCost: 6.4e4, population: 160, shops: [3, 4, 5], req: { level: 40, pop: 110, projects: {} } },
  { id: 2, name: 'Neustadt', unlockCost: 3.7e7, population: 400, shops: [6, 7, 8], req: { level: 50, pop: 420, projects: { bus: 1 } } },
  { id: 3, name: 'Hafen-City', unlockCost: 5e10, population: 1000, shops: [9, 10, 11], req: { level: 50, pop: 1100, projects: { bus: 2, park: 1 } } }
];

export const TRACKS = [
  { id: 'quality', name: 'Qualität', short: 'Produkte teurer', stat: 'value', growth: 1.21, per: 0.1, perk: 1.6 },
  { id: 'attract', name: 'Schaufenster', short: 'mehr Kunden', stat: 'arrival', growth: 1.2, per: 0.05, perk: 1.5 },
  { id: 'speed', name: 'Ausstattung', short: 'schneller bedienen', stat: 'time', growth: 1.2, per: 0.05, perk: 1.5 }
];

export const PERKS = [
  ['Hausrezept', 'Bio-Zutaten', 'Feinkost', 'Meisterqualität'],
  ['Neues Schild', 'Leuchtreklame', 'Stadtgespräch', 'Kultladen'],
  ['Zweite Kasse', 'Profi-Geräte', 'Kartenzahlung', 'Vollautomatik']
];

export const STAFF_GROWTH = 5;

// value/arrival: Faktoren; gain/loss: Faktoren auf Zufriedenheits-Zuwachs bzw. -Verlust
export const PRICE_MODES = [
  { id: 'cheap', name: 'Günstig', short: 'mehr Kunden, billiger', value: 0.8, arrival: 1.5, gain: 1.6, loss: 0.6 },
  { id: 'normal', name: 'Normal', short: 'ausgewogen', value: 1, arrival: 1, gain: 1, loss: 1 },
  { id: 'premium', name: 'Premium', short: 'teurer, weniger Kunden', value: 1.7, arrival: 0.55, gain: 0.6, loss: 1.8 }
];
// Preiserhöhung verärgert Stammkunden: Zufriedenheit -PRICE_HIKE x (Wertfaktor neu / alt - 1).
// Verhindert Preis-Ping-Pong (billig anlocken, teuer verkaufen).
export const PRICE_HIKE = 0.06;

// per: Wirkung je Stufe; cost: Startpreis; growth: Preisfaktor je Stufe
export const PROJECTS = [
  { id: 'ads', name: 'Stadtwerbung', short: 'mehr Kunden in allen Läden', max: 10, cost: 2500, growth: 9, per: 0.12 },
  { id: 'bus', name: 'Buslinie', short: 'mehr Einwohner', max: 10, cost: 3e5, growth: 12, per: 0.3 },
  { id: 'park', name: 'Stadtpark', short: 'zufriedenere Kunden', max: 5, cost: 5e6, growth: 15, per: 0.04 },
  { id: 'school', name: 'Berufsschule', short: 'Mitarbeiter arbeiten schneller', max: 10, cost: 1e5, growth: 10, per: 0.1 },
  { id: 'bank', name: 'Sparkasse', short: 'mehr Offline-Verdienst', max: 5, cost: 5e4, growth: 14, per: 0.1 }
];
const PROJECT_BY_ID = Object.create(null);
for (const p of PROJECTS) PROJECT_BY_ID[p.id] = p;

const valid = (state, i) => !!state && Array.isArray(state.shops) && Number.isInteger(i) && i >= 0 && i < SHOPS.length;
const built = (state, i) => valid(state, i) && state.shops[i].level > 0;
const validT = t => Number.isInteger(t) && t >= 0 && t < TRACKS.length;
const fin = v => (Number.isFinite(v) ? v : 0);
const clamp01 = v => (v > 1 ? 1 : v > 0 ? v : 0);
const addMoney = (state, v) => {
  if (!(v > 0) || !Number.isFinite(v)) return;
  state.money = Math.min(MAX_MONEY, state.money + v);
  state.lifetime = Math.min(MAX_MONEY, state.lifetime + v);
};
const pay = (state, cost) => { state.money = Math.max(0, state.money - cost); };
const syncLevel = s => { s.level = s.built ? 1 + s.tracks[0] + s.tracks[1] + s.tracks[2] : 0; };

function newShop() {
  return { built: false, level: 0, tracks: [0, 0, 0], staff: 0, price: 1, happy: START_HAPPY, queue: 0, progress: 0, sold: 0, spawn: 0, tipCd: 0 };
}

export function createState() {
  const shops = SHOPS.map(newShop);
  shops[0].built = true;
  shops[0].staff = 1;
  shops[0].spawn = 0.8;
  syncLevel(shops[0]);
  const projects = {};
  for (const p of PROJECTS) projects[p.id] = 0;
  return { version: SAVE_VERSION, money: 0, lifetime: 0, districts: 1, projects, fest: { left: 0, cooldown: 0 }, playTime: 0, shops, lastSaved: Date.now() };
}

// ---------- Wege ----------
function trackMult(t, lv) {
  const tr = TRACKS[t];
  return (1 + tr.per * lv) * Math.pow(tr.perk, Math.floor(lv / PERK_STEP));
}

export function trackLevel(state, i, t) {
  if (!valid(state, i) || !validT(t)) return 0;
  return state.shops[i].tracks[t];
}

export function trackCost(state, i, t, n = 1) {
  if (!built(state, i) || !validT(t)) return Infinity;
  n = Math.floor(n);
  const lv = state.shops[i].tracks[t];
  if (!(n >= 1) || lv + n > TRACK_MAX) return Infinity;
  const g = TRACKS[t].growth;
  const c = SHOPS[i].costs[t] * Math.pow(g, lv) * (Math.pow(g, n) - 1) / (g - 1);
  return Number.isFinite(c) ? c : Infinity;
}

export function maxTrackUpgrades(state, i, t) {
  if (!built(state, i) || !validT(t)) return 0;
  let n = 0;
  const left = TRACK_MAX - state.shops[i].tracks[t];
  while (n < left && trackCost(state, i, t, n + 1) <= state.money) n++;
  return n;
}

export function nextPerk(state, i, t) {
  if (!valid(state, i) || !validT(t)) return null;
  const k = Math.floor(state.shops[i].tracks[t] / PERK_STEP);
  if (k >= PERKS[t].length) return null;
  return { level: (k + 1) * PERK_STEP, name: PERKS[t][k] };
}

export function upgradeTrack(state, i, t, n = 1) {
  if (!built(state, i) || !validT(t)) return null;
  n = Math.floor(n);
  if (!(n >= 1)) return null;
  const cost = trackCost(state, i, t, n);
  if (!Number.isFinite(cost) || state.money < cost) return null;
  const s = state.shops[i];
  const k0 = Math.floor(s.tracks[t] / PERK_STEP);
  pay(state, cost);
  s.tracks[t] += n;
  syncLevel(s);
  const k1 = Math.floor(s.tracks[t] / PERK_STEP);
  return { levels: n, cost, perk: k1 > k0 ? PERKS[t][k1 - 1] : null };
}

export function trackPreview(state, i, t, n = 1) {
  if (!built(state, i) || !validT(t)) return null;
  n = Math.floor(n);
  if (!(n >= 1)) n = 1;
  const s = state.shops[i];
  const stat = TRACKS[t].stat;
  const get = () => (stat === 'value' ? valueWith(state, i, false) : stat === 'arrival' ? arrivalWith(state, i, false) : serviceTime(state, i));
  const before = get();
  const old = s.tracks[t];
  s.tracks[t] = Math.min(TRACK_MAX, old + n);
  syncLevel(s);
  const after = get();
  s.tracks[t] = old;
  syncLevel(s);
  return { stat, before, after };
}

// ---------- Projekte ----------
export function projectLevel(state, id) {
  const p = PROJECT_BY_ID[id];
  if (!p || !state || !state.projects) return 0;
  return state.projects[id] | 0;
}

export function projectCost(state, id) {
  const p = PROJECT_BY_ID[id];
  if (!p) return Infinity;
  const lv = projectLevel(state, id);
  if (lv >= p.max) return Infinity;
  return p.cost * Math.pow(p.growth, lv);
}

export function buyProject(state, id) {
  const cost = projectCost(state, id);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  pay(state, cost);
  state.projects[id]++;
  return true;
}

function effectAt(id, lv) {
  const p = PROJECT_BY_ID[id];
  if (id === 'park') return HAPPY.base + p.per * lv;          // Grundwert der Zufriedenheit
  if (id === 'bank') return OFFLINE_EFFICIENCY + p.per * lv; // Offline-Effizienz
  return 1 + p.per * lv;                                     // Faktor
}

export function projectEffect(state, id) {
  if (!PROJECT_BY_ID[id]) return 0;
  return effectAt(id, projectLevel(state, id));
}

export function projectPreview(state, id) {
  const p = PROJECT_BY_ID[id];
  if (!p) return null;
  const lv = projectLevel(state, id);
  return { before: effectAt(id, lv), after: effectAt(id, Math.min(p.max, lv + 1)) };
}

export function offlineEfficiency(state) {
  return Math.min(OFFLINE_EFFICIENCY_MAX, effectAt('bank', projectLevel(state, 'bank')));
}

export function offlineCap(state) {
  const p = PROJECT_BY_ID.bank;
  return OFFLINE_CAP + (OFFLINE_CAP_MAX - OFFLINE_CAP) * projectLevel(state, 'bank') / p.max;
}

// ---------- Kennzahlen ----------
export function population(state) {
  let p = 0;
  for (let d = 0; d < state.districts && d < DISTRICTS.length; d++) p += DISTRICTS[d].population;
  for (const s of state.shops) p += s.level * POP_PER_LEVEL;
  return p * projectEffect(state, 'bus');
}

const festActive = state => !!state.fest && state.fest.left > 0;

function rawArrival(state, i, fest) {
  const s = state.shops[i];
  return BASE_ARRIVAL * SHOPS[i].demand * Math.pow(population(state) / POP_REF, POP_EXP) * trackMult(1, s.tracks[1]) * (0.5 + s.happy) *
    projectEffect(state, 'ads') * (fest ? FEST_BOOST : 1);
}

// Zustrom: weiche Sättigung bei ARRIVAL_MAX, danach Preis-Faktor, hart gekappt auf ARRIVAL_MAX
function arrivalWith(state, i, fest) {
  if (!built(state, i)) return 0;
  const raw = rawArrival(state, i, fest);
  if (!(raw > 0) || !Number.isFinite(raw)) return 0;
  const max = ARRIVAL_MAX * (fest ? FEST_CAP : 1);
  const x = raw / max;
  const sat = raw / Math.pow(1 + Math.pow(x, SAT_K), 1 / SAT_K);
  return Math.min(max, sat * PRICE_MODES[state.shops[i].price].arrival);
}

export function arrivalRate(state, i) {
  return arrivalWith(state, i, festActive(state));
}

export function serviceTime(state, i) {
  if (!valid(state, i)) return Infinity;
  return SHOPS[i].serviceTime / trackMult(2, state.shops[i].tracks[2]);
}

// Kunden pro Sekunde, die der Laden schafft
export function capacity(state, i) {
  if (!built(state, i)) return 0;
  return state.shops[i].staff * projectEffect(state, 'school') / serviceTime(state, i);
}

export function saleValue(state, i) {
  return valueWith(state, i, festActive(state));
}

function valueWith(state, i, fest) {
  if (!valid(state, i)) return 0;
  const s = state.shops[i];
  return SHOPS[i].baseValue * trackMult(0, s.tracks[0]) * PRICE_MODES[s.price].value * (fest ? FEST_VALUE : 1);
}

export function maxQueue(state, i) {
  if (!valid(state, i)) return 0;
  return 3 + state.shops[i].staff;
}

export function happiness(state, i) {
  if (!valid(state, i)) return 0;
  return state.shops[i].happy;
}

function happyBase(state) {
  return Math.min(1, projectEffect(state, 'park'));
}

// erwartete Änderung der Zufriedenheit pro Sekunde (für Anzeige-Trend und Schnellsimulation)
export function happyTrend(state, i) {
  if (!built(state, i)) return 0;
  const s = state.shops[i];
  const pm = PRICE_MODES[s.price];
  const arr = arrivalRate(state, i), cap = capacity(state, i);
  let d = (happyBase(state) - s.happy) * HAPPY.drift;
  if (arr <= cap) d += HAPPY.sale * pm.gain * arr;
  else if (!festActive(state)) {
    const over = arr - cap;
    d -= pm.loss * (HAPPY.reject * over + HAPPY.wait * (maxQueue(state, i) - s.staff) * Math.min(1, over / (0.2 * cap)));
  }
  return d;
}

// Zufriedenheit, auf die sich der Laden mit Preisstrategie mode langfristig einpendelt
export function happyEquilibrium(state, i, mode) {
  if (!built(state, i)) return 0;
  const s = state.shops[i];
  const oldP = s.price, oldH = s.happy;
  if (Number.isInteger(mode) && mode >= 0 && mode < PRICE_MODES.length) s.price = mode;
  const tr = h => { s.happy = h; return happyTrend(state, i); };
  let res;
  if (tr(1) >= 0) res = 1;
  else if (tr(0) <= 0) res = 0;
  else {
    let lo = 0, hi = 1;
    for (let k = 0; k < 30; k++) {
      const m = (lo + hi) / 2;
      if (tr(m) > 0) lo = m; else hi = m;
    }
    res = (lo + hi) / 2;
  }
  s.price = oldP;
  s.happy = oldH;
  return res;
}

// langfristig erwartete Einnahmen je Preisstrategie und die beste Wahl (Tipp fürs HUD)
export function priceAdvice(state, i) {
  if (!built(state, i)) return null;
  const s = state.shops[i];
  const oldP = s.price, oldH = s.happy;
  const incomes = PRICE_MODES.map((_, m) => {
    const h = happyEquilibrium(state, i, m);
    s.price = m;
    s.happy = h;
    const v = shopIncome(state, i);
    s.price = oldP;
    s.happy = oldH;
    return v;
  });
  let best = 1;
  for (let m = 0; m < incomes.length; m++) if (incomes[m] > incomes[best] * 1.0001) best = m;
  return { best, incomes };
}

function incomeWith(state, i, fest) {
  if (!built(state, i)) return 0;
  return Math.min(arrivalWith(state, i, fest), capacity(state, i)) * valueWith(state, i, fest);
}

export function shopIncome(state, i) {
  return incomeWith(state, i, festActive(state));
}

export function incomePerSecond(state) {
  let sum = 0;
  for (let i = 0; i < SHOPS.length; i++) sum += shopIncome(state, i);
  return Number.isFinite(sum) ? sum : 0;
}

function baseIncome(state) {
  let sum = 0;
  for (let i = 0; i < SHOPS.length; i++) sum += incomeWith(state, i, false);
  return Number.isFinite(sum) ? sum : 0;
}

export function customersPerSecond(state) {
  let sum = 0;
  for (let i = 0; i < SHOPS.length; i++) sum += arrivalRate(state, i);
  return sum;
}

// ---------- Bauen / Personal / Preise ----------
export function buildCost(state, i) {
  if (!valid(state, i)) return Infinity;
  return SHOPS[i].buildCost;
}

export function staffCost(state, i) {
  if (!built(state, i)) return Infinity;
  const s = state.shops[i];
  if (s.staff >= maxStaff(state, i)) return Infinity;
  return SHOPS[i].staffBase * Math.pow(STAFF_GROWTH, s.staff - 1);
}

export function maxStaff() {
  return MAX_STAFF;
}

export function shopUnlocked(state, i) {
  return valid(state, i) && SHOPS[i].district < state.districts;
}

export function canBuild(state, i) {
  return shopUnlocked(state, i) && !state.shops[i].built && state.money >= buildCost(state, i);
}

export function build(state, i) {
  if (!canBuild(state, i)) return false;
  pay(state, buildCost(state, i));
  const s = state.shops[i];
  Object.assign(s, newShop(), { built: true, staff: 1, spawn: 0.5, sold: s.sold });
  syncLevel(s);
  return true;
}

export function hireStaff(state, i) {
  if (!built(state, i)) return false;
  const cost = staffCost(state, i);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  pay(state, cost);
  state.shops[i].staff++;
  return true;
}

export function setPrice(state, i, mode) {
  if (!built(state, i) || !Number.isInteger(mode) || mode < 0 || mode >= PRICE_MODES.length) return false;
  const s = state.shops[i];
  const up = PRICE_MODES[mode].value / PRICE_MODES[s.price].value;
  if (up > 1) s.happy = clamp01(fin(s.happy) - PRICE_HIKE * (up - 1));
  s.price = mode;
  return true;
}

// ---------- Stadtteile ----------
export function districtCost(state) {
  if (state.districts >= DISTRICTS.length) return Infinity;
  return DISTRICTS[state.districts].unlockCost;
}

export function districtRequirements(state) {
  if (state.districts >= DISTRICTS.length) return null;
  const d = DISTRICTS[state.districts];
  const prev = DISTRICTS[state.districts - 1];
  const req = d.req;
  const items = [];
  const add = (text, have, need) => items.push({ text, have, need, done: have >= need });
  const sh = prev.shops.map(i => state.shops[i]);
  add(`Alle Läden in ${prev.name} gebaut`, sh.filter(s => s.built).length, sh.length);
  add(`Jeder Laden in ${prev.name} mind. Stufe ${req.level}`, Math.min(...sh.map(s => s.level)), req.level);
  add('Einwohner', Math.floor(population(state)), req.pop);
  for (const id of Object.keys(req.projects)) add(`${PROJECT_BY_ID[id].name} Stufe ${req.projects[id]}`, projectLevel(state, id), req.projects[id]);
  add('Geld', state.money, d.unlockCost);
  return { district: state.districts, cost: d.unlockCost, items };
}

export function canUnlockDistrict(state) {
  const r = districtRequirements(state);
  return !!r && r.items.every(x => x.done);
}

export function unlockDistrict(state) {
  if (!canUnlockDistrict(state)) return false;
  pay(state, districtCost(state));
  state.districts++;
  return true;
}

// ---------- Stadtfest ----------
export function festCost(state) {
  return Math.max(FEST_MIN_COST, baseIncome(state) * FEST_INCOME_SECONDS);
}

export function festState(state) {
  const f = state.fest;
  const active = f.left > 0;
  const cost = festCost(state);
  return { active, left: f.left, cooldown: f.cooldown, cost, ready: !active && f.cooldown <= 0, affordable: state.money >= cost };
}

export function startFest(state) {
  const f = state.fest;
  if (f.left > 0 || f.cooldown > 0) return false;
  const cost = festCost(state);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  pay(state, cost);
  f.left = FEST_DURATION;
  f.cooldown = FEST_DURATION + FEST_COOLDOWN;
  return true;
}

// ---------- Spielablauf ----------
export function tick(state, dt) {
  const events = [];
  if (!Number.isFinite(dt) || dt <= 0) return events;
  dt = Math.min(dt, 1);
  state.playTime = fin(state.playTime) + dt;
  const f = state.fest;
  const festOn = f.left > 0;
  const base = happyBase(state);
  for (let i = 0; i < SHOPS.length; i++) {
    const s = state.shops[i];
    if (!s.built) continue;
    const pm = PRICE_MODES[s.price];
    s.tipCd = Math.max(0, fin(s.tipCd) - dt);
    s.spawn = fin(s.spawn) + arrivalRate(state, i) * dt;
    while (s.spawn >= 1) {
      s.spawn -= 1;
      events.push({ type: 'spawn', shop: i });
    }
    let h = fin(s.happy) + (base - s.happy) * HAPPY.drift * dt;
    const waiting = Math.max(0, s.queue - s.staff);
    if (!festOn && waiting > 0) h -= HAPPY.wait * waiting * pm.loss * dt;
    if (s.queue > 0) {
      const st = serviceTime(state, i);
      s.progress = fin(s.progress) + dt * s.staff * projectEffect(state, 'school');
      while (s.queue > 0 && s.progress >= st) {
        s.progress -= st;
        s.queue--;
        s.sold++;
        if (waiting === 0) h += HAPPY.sale * pm.gain;
        const amount = saleValue(state, i);
        addMoney(state, amount);
        events.push({ type: 'sale', shop: i, amount });
      }
      if (s.queue === 0) s.progress = 0;
    } else s.progress = 0;
    s.happy = clamp01(h);
  }
  if (festOn) {
    f.left = Math.max(0, f.left - dt);
    if (f.left === 0) events.push({ type: 'fest', active: false });
  }
  f.cooldown = Math.max(0, fin(f.cooldown) - dt);
  return events;
}

export function arrive(state, i) {
  if (!built(state, i)) return false;
  const s = state.shops[i];
  if (s.queue >= maxQueue(state, i)) {
    if (!festActive(state)) s.happy = clamp01(s.happy - HAPPY.reject * PRICE_MODES[s.price].loss);
    return false;
  }
  s.queue++;
  return true;
}

export function tapShop(state, i) {
  if (!built(state, i)) return { boosted: false, tip: 0 };
  const s = state.shops[i];
  if (fin(s.tipCd) > 0) return { boosted: false, tip: 0 };
  s.tipCd = TAP_COOLDOWN;
  if (s.queue > 0) {
    const st = serviceTime(state, i);
    s.progress = Math.min(st, fin(s.progress) + TAP_WORK * s.staff * projectEffect(state, 'school'));
    return { boosted: true, tip: 0 };
  }
  const tip = saleValue(state, i) * TIP_FACTOR;
  addMoney(state, tip);
  return { boosted: false, tip };
}

export function applyOffline(state, seconds) {
  for (const s of state.shops) {
    s.queue = 0;
    s.progress = 0;
    s.spawn = 0;
    s.tipCd = 0;
  }
  const f = state.fest;
  f.left = 0;
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  f.cooldown = Math.max(0, f.cooldown - seconds);
  const earned = baseIncome(state) * Math.min(seconds, offlineCap(state)) * offlineEfficiency(state);
  if (!(earned > 0) || !Number.isFinite(earned)) return 0;
  const before = state.money;
  addMoney(state, earned);
  return state.money - before;
}

// ---------- Speichern ----------
export function serialize(state) {
  return JSON.stringify({
    version: SAVE_VERSION,
    money: state.money,
    lifetime: state.lifetime,
    districts: state.districts,
    projects: Object.fromEntries(PROJECTS.map(p => [p.id, projectLevel(state, p.id)])),
    fest: { left: state.fest.left, cooldown: state.fest.cooldown },
    playTime: state.playTime,
    shops: state.shops.map(s => ({ built: s.built, tracks: s.tracks.slice(), staff: s.staff, price: s.price, happy: s.happy, sold: s.sold })),
    lastSaved: Date.now()
  });
}

const own = (o, k) => (o && Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
const num = (v, min, max, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v, min, max, def) => Math.floor(num(v, min, max, def));
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

export function deserialize(raw) {
  let d;
  try {
    d = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!isObj(d) || own(d, 'version') !== SAVE_VERSION) return null;
  const st = createState();
  st.money = num(own(d, 'money'), 0, MAX_MONEY, 0);
  st.lifetime = Math.max(st.money, num(own(d, 'lifetime'), 0, MAX_MONEY, 0));
  st.districts = int(own(d, 'districts'), 1, DISTRICTS.length, 1);
  const pr = isObj(own(d, 'projects')) ? d.projects : {};
  for (const p of PROJECTS) st.projects[p.id] = int(own(pr, p.id), 0, p.max, 0);
  const fe = isObj(own(d, 'fest')) ? d.fest : {};
  st.fest.left = num(own(fe, 'left'), 0, FEST_DURATION, 0);
  st.fest.cooldown = Math.max(st.fest.left, num(own(fe, 'cooldown'), 0, FEST_DURATION + FEST_COOLDOWN, 0));
  st.playTime = num(own(d, 'playTime'), 0, 1e12, 0);
  const now = Date.now();
  st.lastSaved = num(own(d, 'lastSaved'), 0, now, now);
  const src = Array.isArray(own(d, 'shops')) ? d.shops : [];
  for (let i = 0; i < SHOPS.length; i++) {
    const o = isObj(src[i]) ? src[i] : {};
    const s = st.shops[i];
    s.built = (own(o, 'built') === true || i === 0) && SHOPS[i].district < st.districts;
    const tr = Array.isArray(own(o, 'tracks')) ? o.tracks : [];
    s.tracks = [0, 1, 2].map(t => (s.built ? int(tr[t], 0, TRACK_MAX, 0) : 0));
    s.staff = s.built ? int(own(o, 'staff'), 1, MAX_STAFF, 1) : 0;
    s.price = int(own(o, 'price'), 0, PRICE_MODES.length - 1, 1);
    s.happy = num(own(o, 'happy'), 0, 1, START_HAPPY);
    s.sold = int(own(o, 'sold'), 0, 1e15, 0);
    s.queue = 0;
    s.progress = 0;
    s.spawn = 0;
    s.tipCd = 0;
    syncLevel(s);
  }
  return st;
}

// ---------- Formatierung ----------
const UNITS = ['', 'Tsd.', 'Mio.', 'Mrd.', 'Bio.', 'Brd.', 'Trio.', 'Trd.', 'Quad.', 'Qrd.', 'Quint.'];

export function format(n, roundUp = false) {
  if (typeof n !== 'number' || Number.isNaN(n)) return '0';
  if (n === Infinity) return '∞';
  if (n === -Infinity) return '-∞';
  if (n < 0) return '-' + format(-n, !roundUp);
  const rnd = roundUp ? x => Math.ceil(x - 1e-9) : x => Math.floor(x + 1e-9);
  if (n < 1000) {
    const v = rnd(n);
    if (v < 1000) return String(v);
  }
  let u = Math.max(1, Math.floor(Math.log10(n) / 3));
  if (Math.pow(1000, u) > n) u--;
  if (u < 1) u = 1;
  for (;;) {
    if (u >= UNITS.length) {
      const e = Math.floor(Math.log10(n));
      const m = rnd(n / Math.pow(10, e) * 100) / 100;
      return m.toFixed(2).replace('.', ',') + 'e' + e;
    }
    const v = rnd(n / Math.pow(1000, u) * 100) / 100;
    if (v >= 1000) { u++; continue; }
    return v.toFixed(2).replace('.', ',') + ' ' + UNITS[u];
  }
}

export function formatTime(sec) {
  if (sec === Infinity) return '∞';
  if (typeof sec !== 'number' || !Number.isFinite(sec) || sec <= 0) return '0 s';
  if (sec < 10) {
    const v = (Math.ceil(sec * 10 - 1e-9) / 10).toFixed(1).replace('.', ',').replace(/,0$/, '');
    return v + ' s';
  }
  const t = Math.ceil(sec - 1e-9);
  if (t < 60) return t + ' s';
  if (t < 3600) {
    const m = Math.floor(t / 60), s = t % 60;
    return s ? `${m} min ${s} s` : `${m} min`;
  }
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return m ? `${h} h ${m} min` : `${h} h`;
}
