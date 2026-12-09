export const SAVE_KEY = 'stadtTycoon3dSave_v1';
export const OFFLINE_CAP = 8 * 3600;
export const OFFLINE_EFFICIENCY = 0.5;
export const MAX_LEVEL = 5000;
export const MAX_STAFF = 5;
export const MAX_ADS = 50;
export const WALK_TIME = 6;
export const COST_GROWTH = 1.15;
export const STAFF_GROWTH = 2.5;
export const STAFF_COST_FACTOR = 2;
export const STAFF_ATTRACT = 0.15;
export const SPEEDUP = 1.6;
export const ARRIVAL_MAX = 0.8;
export const MAX_MONEY = 1e300;

export const SHOPS = [
  { id: 'lemon', name: 'Limonadenstand', district: 0, buildCost: 0, baseValue: 1, serviceTime: 3, color: '#f6c945', product: 'Limonade', upBase: 2 },
  { id: 'bakery', name: 'Bäckerei', district: 0, buildCost: 40, baseValue: 4, serviceTime: 4, color: '#c8743a', product: 'Brezel', upBase: 12 },
  { id: 'ice', name: 'Eisdiele', district: 0, buildCost: 300, baseValue: 16, serviceTime: 5, color: '#ff8fc7', product: 'Eis', upBase: 80 },
  { id: 'pizza', name: 'Pizzeria', district: 1, buildCost: 2500, baseValue: 70, serviceTime: 6, color: '#e63b2e', product: 'Pizza', upBase: 600 },
  { id: 'flowers', name: 'Blumenladen', district: 1, buildCost: 1.5e4, baseValue: 300, serviceTime: 6, color: '#4cc35a', product: 'Blumen', upBase: 3500 },
  { id: 'books', name: 'Buchladen', district: 1, buildCost: 9e4, baseValue: 1300, serviceTime: 7, color: '#8a5a2b', product: 'Buch', upBase: 2e4 },
  { id: 'cinema', name: 'Kino', district: 2, buildCost: 6e5, baseValue: 6000, serviceTime: 8, color: '#7b3fe4', product: 'Kinokarte', upBase: 1.3e5 },
  { id: 'tech', name: 'Elektronikmarkt', district: 2, buildCost: 4e6, baseValue: 2.8e4, serviceTime: 8, color: '#1e90ff', product: 'Kopfhörer', upBase: 8e5 },
  { id: 'gym', name: 'Fitnessstudio', district: 2, buildCost: 2.5e7, baseValue: 1.3e5, serviceTime: 9, color: '#ff7a00', product: 'Training', upBase: 5e6 },
  { id: 'hotel', name: 'Hotel', district: 3, buildCost: 1.8e8, baseValue: 7e5, serviceTime: 10, color: '#00b3a4', product: 'Übernachtung', upBase: 3.5e7 },
  { id: 'mall', name: 'Kaufhaus', district: 3, buildCost: 1.3e9, baseValue: 4e6, serviceTime: 10, color: '#e0218a', product: 'Einkaufstüte', upBase: 2.5e8 },
  { id: 'space', name: 'Raumfahrt-Shop', district: 3, buildCost: 1e10, baseValue: 2.5e7, serviceTime: 12, color: '#2b3a8f', product: 'Raketenmodell', upBase: 2e9 }
];

export const DISTRICTS = [
  { id: 0, name: 'Altstadt', unlockCost: 0, population: 60, shops: [0, 1, 2] },
  { id: 1, name: 'Marktviertel', unlockCost: 1.5e4, population: 160, shops: [3, 4, 5] },
  { id: 2, name: 'Neustadt', unlockCost: 2e6, population: 400, shops: [6, 7, 8] },
  { id: 3, name: 'Hafen-City', unlockCost: 1.5e8, population: 1000, shops: [9, 10, 11] }
];

export const MILESTONES = [10, 25, 50, 100];

const valid = (state, i) => state && Number.isInteger(i) && i >= 0 && i < SHOPS.length;
const built = (state, i) => valid(state, i) && state.shops[i].level > 0;
const fin = v => (Number.isFinite(v) ? v : 0);
const addMoney = (state, v) => {
  if (!(v > 0) || !Number.isFinite(v)) return;
  state.money = Math.min(MAX_MONEY, state.money + v);
  state.lifetime = Math.min(MAX_MONEY, state.lifetime + v);
};

export function milestoneCount(level) {
  if (!(level > 0)) return 0;
  let m = 0;
  for (const t of MILESTONES) if (level >= t) m++;
  if (level >= 200) m += Math.floor(level / 100) - 1;
  return m;
}

export function nextMilestone(level) {
  for (const t of MILESTONES) if (level < t) return t;
  return Math.max(200, (Math.floor(level / 100) + 1) * 100);
}

export function createState() {
  const shops = SHOPS.map(() => ({ level: 0, staff: 0, queue: 0, progress: 0, sold: 0, spawn: 0, tipCd: 0 }));
  shops[0].level = 1;
  shops[0].staff = 1;
  shops[0].spawn = 0.8;
  return { version: 1, money: 0, lifetime: 0, districts: 1, ads: 0, shops, lastSaved: Date.now() };
}

export function population(state) {
  let p = 0;
  for (let d = 0; d < state.districts && d < DISTRICTS.length; d++) p += DISTRICTS[d].population;
  for (const s of state.shops) p += Math.min(s.level, 2000) * 0.5;
  return p;
}

export function adsMultiplier(state) {
  return 1 + 0.25 * state.ads;
}

export function arrivalRate(state, i) {
  if (!built(state, i)) return 0;
  const { level: lv, staff } = state.shops[i];
  const raw = 0.2 * Math.pow(population(state), 0.4) * adsMultiplier(state) * (1 + 0.06 * Math.sqrt(Math.min(lv, 2000))) * (1 + STAFF_ATTRACT * (Math.min(staff, MAX_STAFF) - 1));
  return ARRIVAL_MAX * raw / (raw + ARRIVAL_MAX);
}

export function serviceTime(state, i) {
  if (!valid(state, i)) return Infinity;
  return SHOPS[i].serviceTime / Math.pow(SPEEDUP, milestoneCount(state.shops[i].level));
}

export function saleValue(state, i) {
  if (!valid(state, i)) return 0;
  const lv = Math.max(1, state.shops[i].level);
  return SHOPS[i].baseValue * lv * Math.pow(2, milestoneCount(lv));
}

export function maxQueue(state, i) {
  if (!valid(state, i)) return 0;
  return 3 + state.shops[i].staff;
}

export function buildCost(state, i) {
  if (!valid(state, i)) return Infinity;
  return SHOPS[i].buildCost;
}

export function upgradeCost(state, i, n = 1) {
  if (!built(state, i)) return Infinity;
  n = Math.floor(n);
  const lv = state.shops[i].level;
  if (!(n >= 1) || lv + n > MAX_LEVEL) return Infinity;
  const r = COST_GROWTH;
  const c = SHOPS[i].upBase * Math.pow(r, lv - 1) * (Math.pow(r, n) - 1) / (r - 1);
  return Number.isFinite(c) ? c : Infinity;
}

export function maxUpgrades(state, i) {
  if (!built(state, i)) return 0;
  const lv = state.shops[i].level;
  const money = state.money;
  const r = COST_GROWTH;
  const first = SHOPS[i].upBase * Math.pow(r, lv - 1);
  if (!(money >= first)) return 0;
  let n = Math.floor(Math.log(money * (r - 1) / first + 1) / Math.log(r));
  n = Math.max(0, Math.min(n, MAX_LEVEL - lv));
  while (n > 0 && upgradeCost(state, i, n) > money) n--;
  while (lv + n < MAX_LEVEL && upgradeCost(state, i, n + 1) <= money) n++;
  return n;
}

export function staffCost(state, i) {
  if (!built(state, i)) return Infinity;
  const s = state.shops[i];
  if (s.staff >= maxStaff(state, i)) return Infinity;
  return SHOPS[i].upBase * Math.pow(COST_GROWTH, s.level - 1) * STAFF_COST_FACTOR * Math.pow(STAFF_GROWTH, s.staff - 1);
}

export function maxStaff() {
  return MAX_STAFF;
}

export function districtCost(state) {
  if (state.districts >= DISTRICTS.length) return Infinity;
  return DISTRICTS[state.districts].unlockCost;
}

export function adCost(state) {
  if (state.ads >= MAX_ADS) return Infinity;
  return 150 * Math.pow(6, state.ads);
}

export function shopUnlocked(state, i) {
  return valid(state, i) && SHOPS[i].district < state.districts;
}

export function canBuild(state, i) {
  return shopUnlocked(state, i) && state.shops[i].level === 0 && state.money >= buildCost(state, i);
}

export function build(state, i) {
  if (!canBuild(state, i)) return false;
  const s = state.shops[i];
  state.money = Math.max(0, state.money - buildCost(state, i));
  s.level = 1;
  s.staff = 1;
  s.queue = 0;
  s.progress = 0;
  s.spawn = 0.5;
  return true;
}

export function upgrade(state, i, n = 1) {
  if (!built(state, i)) return null;
  n = Math.floor(n);
  if (!(n >= 1)) return null;
  const cost = upgradeCost(state, i, n);
  if (!Number.isFinite(cost) || state.money < cost) return null;
  const s = state.shops[i];
  const before = milestoneCount(s.level);
  state.money = Math.max(0, state.money - cost);
  s.level += n;
  return { levels: n, cost, speedup: milestoneCount(s.level) > before };
}

export function hireStaff(state, i) {
  if (!built(state, i)) return false;
  const cost = staffCost(state, i);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  state.money = Math.max(0, state.money - cost);
  state.shops[i].staff++;
  return true;
}

export function unlockDistrict(state) {
  const cost = districtCost(state);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  state.money = Math.max(0, state.money - cost);
  state.districts++;
  return true;
}

export function buyAds(state) {
  const cost = adCost(state);
  if (!Number.isFinite(cost) || state.money < cost) return false;
  state.money = Math.max(0, state.money - cost);
  state.ads++;
  return true;
}

export function tick(state, dt) {
  const events = [];
  if (!Number.isFinite(dt) || dt <= 0) return events;
  dt = Math.min(dt, 1);
  for (let i = 0; i < SHOPS.length; i++) {
    const s = state.shops[i];
    if (s.level <= 0) continue;
    s.tipCd = Math.max(0, fin(s.tipCd) - dt);
    s.spawn = fin(s.spawn) + arrivalRate(state, i) * dt;
    while (s.spawn >= 1) {
      s.spawn -= 1;
      events.push({ type: 'spawn', shop: i });
    }
    if (s.queue > 0) {
      const st = serviceTime(state, i);
      s.progress = fin(s.progress) + dt * s.staff;
      while (s.queue > 0 && s.progress >= st) {
        s.progress -= st;
        s.queue--;
        s.sold++;
        const amount = saleValue(state, i);
        addMoney(state, amount);
        events.push({ type: 'sale', shop: i, amount });
      }
      if (s.queue === 0) s.progress = 0;
    } else s.progress = 0;
  }
  return events;
}

export function arrive(state, i) {
  if (!built(state, i)) return false;
  const s = state.shops[i];
  if (s.queue >= maxQueue(state, i)) return false;
  s.queue++;
  return true;
}

export function tapShop(state, i) {
  if (!built(state, i)) return { boosted: false, tip: 0 };
  const s = state.shops[i];
  if (s.queue > 0) {
    const st = serviceTime(state, i);
    s.progress = Math.min(st, fin(s.progress) + 0.5 * st);
    return { boosted: true, tip: 0 };
  }
  if (fin(s.tipCd) > 0) return { boosted: false, tip: 0 };
  s.tipCd = 1;
  const tip = saleValue(state, i) * 0.1;
  addMoney(state, tip);
  return { boosted: false, tip };
}

export function shopIncome(state, i) {
  if (!built(state, i)) return 0;
  return Math.min(arrivalRate(state, i), state.shops[i].staff / serviceTime(state, i)) * saleValue(state, i);
}

export function incomePerSecond(state) {
  let sum = 0;
  for (let i = 0; i < SHOPS.length; i++) sum += shopIncome(state, i);
  return Number.isFinite(sum) ? sum : 0;
}

export function customersPerSecond(state) {
  let sum = 0;
  for (let i = 0; i < SHOPS.length; i++) sum += arrivalRate(state, i);
  return sum;
}

export function applyOffline(state, seconds) {
  for (const s of state.shops) {
    s.queue = 0;
    s.progress = 0;
    s.spawn = 0;
    s.tipCd = 0;
  }
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  const earned = incomePerSecond(state) * Math.min(seconds, OFFLINE_CAP) * OFFLINE_EFFICIENCY;
  if (!(earned > 0) || !Number.isFinite(earned)) return 0;
  const before = state.money;
  addMoney(state, earned);
  return state.money - before;
}

export function serialize(state) {
  return JSON.stringify({
    version: 1,
    money: state.money,
    lifetime: state.lifetime,
    districts: state.districts,
    ads: state.ads,
    shops: state.shops.map(s => ({ level: s.level, staff: s.staff, queue: 0, progress: 0, sold: s.sold })),
    lastSaved: Date.now()
  });
}

const num = (v, min, max, def) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : def);
const int = (v, min, max, def) => Math.floor(num(v, min, max, def));

export function deserialize(raw) {
  let d;
  try {
    d = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (d.version !== 1) return null;
  const st = createState();
  st.money = num(d.money, 0, MAX_MONEY, 0);
  st.lifetime = Math.max(st.money, num(d.lifetime, 0, MAX_MONEY, 0));
  st.districts = int(d.districts, 1, DISTRICTS.length, 1);
  st.ads = int(d.ads, 0, MAX_ADS, 0);
  const now = Date.now();
  st.lastSaved = num(d.lastSaved, 0, now, now);
  const src = Array.isArray(d.shops) ? d.shops : [];
  for (let i = 0; i < SHOPS.length; i++) {
    const o = src[i] && typeof src[i] === 'object' ? src[i] : {};
    const s = st.shops[i];
    s.level = int(o.level, 0, MAX_LEVEL, 0);
    if (SHOPS[i].district >= st.districts) s.level = 0;
    if (i === 0) s.level = Math.max(1, s.level);
    s.staff = s.level > 0 ? int(o.staff, 1, MAX_STAFF, 1) : 0;
    s.sold = int(o.sold, 0, 1e15, 0);
    s.queue = 0;
    s.progress = 0;
    s.spawn = 0;
    s.tipCd = 0;
  }
  return st;
}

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
