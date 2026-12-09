import * as L from './logic.js';

const out = [];
let passed = 0, failed = 0;
const ok = (cond, name) => {
  if (cond) { passed++; out.push('PASS ' + name); } else { failed++; out.push('FAIL ' + name); }
};
const info = s => out.push('INFO ' + s);
const eq = (a, b, name) => ok(a === b, `${name} (erwartet ${JSON.stringify(b)}, ist ${JSON.stringify(a)})`);
const near = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps * Math.max(1, Math.abs(a), Math.abs(b));

function sane(st) {
  if (!Number.isFinite(st.money) || st.money < 0) return false;
  if (!Number.isFinite(st.lifetime) || st.lifetime < 0) return false;
  if (!Number.isInteger(st.districts) || st.districts < 1 || st.districts > 4) return false;
  if (!Number.isInteger(st.ads) || st.ads < 0) return false;
  if (st.shops.length !== 12) return false;
  for (let i = 0; i < 12; i++) {
    const s = st.shops[i];
    for (const k of ['level', 'staff', 'queue', 'progress', 'sold', 'spawn']) if (!Number.isFinite(s[k]) || s[k] < 0) return false;
    if (s.level > 0 && (s.staff < 1 || s.staff > L.maxStaff(st, i))) return false;
    if (s.queue > L.maxQueue(st, i)) return false;
    if (s.level > 0 && L.SHOPS[i].district >= st.districts) return false;
  }
  return st.shops[0].level >= 1;
}

function rich(m = 1e30) { const s = L.createState(); s.money = m; return s; }

function testApi() {
  eq(L.SAVE_KEY, 'stadtTycoon3dSave_v1', 'SAVE_KEY');
  eq(L.OFFLINE_CAP, 28800, 'OFFLINE_CAP');
  eq(L.SHOPS.length, 12, 'SHOPS Anzahl');
  const ids = ['lemon', 'bakery', 'ice', 'pizza', 'flowers', 'books', 'cinema', 'tech', 'gym', 'hotel', 'mall', 'space'];
  const names = ['Limonadenstand', 'Bäckerei', 'Eisdiele', 'Pizzeria', 'Blumenladen', 'Buchladen', 'Kino', 'Elektronikmarkt', 'Fitnessstudio', 'Hotel', 'Kaufhaus', 'Raumfahrt-Shop'];
  const prods = ['Limonade', 'Brezel', 'Eis', 'Pizza', 'Blumen', 'Buch', 'Kinokarte', 'Kopfhörer', 'Training', 'Übernachtung', 'Einkaufstüte', 'Raketenmodell'];
  ok(L.SHOPS.every((s, i) => s.id === ids[i] && s.name === names[i] && s.product === prods[i] && s.district === Math.floor(i / 3)), 'SHOPS ids/Namen/Produkte/district');
  ok(L.SHOPS.every(s => /^#[0-9a-f]{6}$/i.test(s.color) && s.buildCost >= 0 && s.baseValue > 0 && s.serviceTime > 0), 'SHOPS Felder gueltig');
  ok(new Set(L.SHOPS.map(s => s.color.toLowerCase())).size === 12, 'SHOPS Farben eindeutig');
  ok(L.SHOPS.every((s, i) => i === 0 || s.buildCost > L.SHOPS[i - 1].buildCost), 'Baukosten steigend');
  eq(L.DISTRICTS.length, 4, 'DISTRICTS Anzahl');
  const dn = ['Altstadt', 'Marktviertel', 'Neustadt', 'Hafen-City'];
  ok(L.DISTRICTS.every((d, i) => d.id === i && d.name === dn[i] && d.population > 0 && d.shops.join() === [3 * i, 3 * i + 1, 3 * i + 2].join()), 'DISTRICTS Felder');
  ok(L.DISTRICTS[0].unlockCost === 0 && L.DISTRICTS.every((d, i) => i === 0 || d.unlockCost > L.DISTRICTS[i - 1].unlockCost), 'DISTRICTS Kosten steigend');
  const st = L.createState();
  ok(st.version === 1 && st.money >= 0 && st.lifetime === 0 && st.districts === 1 && st.ads === 0 && typeof st.lastSaved === 'number', 'createState Grundfelder');
  ok(st.shops.length === 12 && st.shops[0].level === 1 && st.shops[0].staff === 1 && st.shops.slice(1).every(s => s.level === 0 && s.staff === 0), 'createState Laeden');
  ok(st.shops.every(s => ['level', 'staff', 'queue', 'progress', 'sold'].every(k => typeof s[k] === 'number')), 'createState Ladenfelder');
  ok(sane(st), 'createState sane');
  const fns = ['createState', 'population', 'arrivalRate', 'serviceTime', 'saleValue', 'maxQueue', 'buildCost', 'upgradeCost', 'maxUpgrades', 'staffCost', 'maxStaff', 'districtCost', 'adCost', 'canBuild', 'build', 'upgrade', 'hireStaff', 'unlockDistrict', 'buyAds', 'tick', 'arrive', 'tapShop', 'incomePerSecond', 'applyOffline', 'serialize', 'deserialize', 'format', 'formatTime'];
  ok(fns.every(f => typeof L[f] === 'function'), 'alle API-Funktionen vorhanden');
  ok(L.population(st) > 0, 'population > 0');
  ok(L.arrivalRate(st, 0) > 0 && L.arrivalRate(st, 1) === 0, 'arrivalRate nur fuer gebaute Laeden');
  ok(L.maxQueue(st, 0) === 3 + st.shops[0].staff, 'maxQueue = 3 + staff');
  eq(L.maxStaff(st, 0), 5, 'maxStaff');
}

function testCosts() {
  const st = L.createState();
  ok(!L.canBuild(st, 1), 'Bäckerei ohne Geld nicht baubar');
  ok(!L.build(st, 1), 'build ohne Geld false');
  ok(!L.canBuild(st, 3), 'Pizzeria gesperrt');
  ok(!L.canBuild(st, 0), 'Limonadenstand schon gebaut');
  ok(L.upgrade(st, 0, 1) === null && st.money === 0, 'upgrade ohne Geld null');
  ok(L.upgrade(st, 1, 1) === null, 'upgrade ungebaut null');
  ok(L.upgrade(st, 0, 0) === null && L.upgrade(st, 0, -3) === null && L.upgrade(st, 0, NaN) === null, 'upgrade n ungueltig null');
  ok(L.upgradeCost(st, 1, 1) === Infinity && L.staffCost(st, 1) === Infinity, 'Kosten ungebaut Infinity');
  const c1 = L.upgradeCost(st, 0, 1), c2 = L.upgradeCost(st, 0, 2), c10 = L.upgradeCost(st, 0, 10);
  ok(c1 > 0 && c2 > c1 * 2 && c10 > c2, 'upgradeCost exponentiell');
  st.money = c1;
  const r = L.upgrade(st, 0, 1);
  ok(r && r.levels === 1 && near(r.cost, c1) && r.speedup === false && st.shops[0].level === 2 && st.money >= 0 && st.money < 1e-9, 'upgrade genau bezahlbar');
  let allExact = true;
  const rnd = mulberry(7);
  for (let k = 0; k < 400; k++) {
    const s = L.createState();
    s.shops[0].level = 1 + Math.floor(rnd() * 300);
    s.money = Math.pow(10, rnd() * 40);
    const n = L.maxUpgrades(s, 0);
    if (n > 0 && L.upgradeCost(s, 0, n) > s.money) allExact = false;
    if (L.upgradeCost(s, 0, n + 1) <= s.money && s.shops[0].level + n < L.MAX_LEVEL) allExact = false;
    if (n > 0) {
      const res = L.upgrade(s, 0, n);
      if (!res || s.money < 0) allExact = false;
    }
  }
  ok(allExact, 'maxUpgrades exakt maximal (400 Zufallsfaelle)');
  const z = L.createState();
  eq(L.maxUpgrades(z, 0), 0, 'maxUpgrades ohne Geld 0');
  eq(L.maxUpgrades(z, 5), 0, 'maxUpgrades ungebaut 0');
  const b = rich(L.SHOPS[1].buildCost);
  ok(L.canBuild(b, 1) && L.build(b, 1) && b.shops[1].level === 1 && b.shops[1].staff === 1 && b.money === 0, 'build Bäckerei');
  ok(!L.build(b, 1), 'build doppelt false');
  const h = rich(1e40);
  let hires = 0;
  while (L.hireStaff(h, 0)) hires++;
  ok(h.shops[0].staff === 5 && hires === 4 && L.staffCost(h, 0) === Infinity, 'hireStaff bis maxStaff');
  const h2 = L.createState();
  h2.money = L.staffCost(h2, 0) - 0.01;
  ok(!L.hireStaff(h2, 0) && h2.shops[0].staff === 1, 'hireStaff ohne Geld false');
  ok(L.staffCost(h, 1) === Infinity, 'staffCost ungebaut Infinity');
  const big = rich(1e300);
  const nBig = L.maxUpgrades(big, 0);
  ok(nBig > 0 && big.shops[0].level + nBig <= L.MAX_LEVEL && L.upgrade(big, 0, nBig) && big.money >= 0 && Number.isFinite(big.money), 'riesiges Geld: upgrade endlich, MAX_LEVEL eingehalten');
  big.shops[0].level = L.MAX_LEVEL;
  ok(L.upgradeCost(big, 0, 1) === Infinity && L.maxUpgrades(big, 0) === 0 && L.upgrade(big, 0, 1) === null, 'MAX_LEVEL Grenze');
}

function testMilestones() {
  const st = L.createState();
  const base = L.SHOPS[0].serviceTime;
  const tAt = lv => { st.shops[0].level = lv; return L.serviceTime(st, 0); };
  ok(near(tAt(1), base) && near(tAt(9), base), 'serviceTime vor Stufe 10 unveraendert');
  ok(near(tAt(10), base / 1.6) && near(tAt(24), base / 1.6), 'Stufe 10 Faktor 1,6');
  ok(near(tAt(25), base / 1.6 ** 2) && near(tAt(50), base / 1.6 ** 3) && near(tAt(100), base / 1.6 ** 4), 'Stufen 25/50/100');
  ok(near(tAt(200), base / 1.6 ** 5) && near(tAt(300), base / 1.6 ** 6) && near(tAt(299), base / 1.6 ** 5), 'Stufen 200/300');
  const s2 = L.createState();
  s2.shops[0].level = 9;
  s2.money = 1e9;
  const r = L.upgrade(s2, 0, 1);
  ok(r && r.speedup === true, 'speedup bei Meilenstein');
  const r2 = L.upgrade(s2, 0, 1);
  ok(r2 && r2.speedup === false, 'kein speedup ohne Meilenstein');
  s2.shops[0].level = 20;
  const r3 = L.upgrade(s2, 0, 10);
  ok(r3 && r3.speedup === true && r3.levels === 10, 'speedup bei Mehrfach-Upgrade ueber Meilenstein');
  const v = [];
  for (let lv = 1; lv < 400; lv++) { st.shops[0].level = lv; v.push(L.saleValue(st, 0)); }
  ok(v.every((x, k) => k === 0 || x > v[k - 1]), 'saleValue streng steigend');
}

function testTick() {
  const st = L.createState();
  st.shops[0].spawn = 0;
  ok(L.tick(st, 0).length === 0 && L.tick(st, -1).length === 0 && L.tick(st, NaN).length === 0 && L.tick(st, Infinity).length === 0, 'tick ungueltiges dt -> keine Events');
  ok(st.shops[0].spawn === 0 && st.money === 0, 'tick ungueltiges dt -> keine Aenderung');
  const rate = L.arrivalRate(st, 0);
  let spawns = 0;
  for (let k = 0; k < 1000; k++) spawns += L.tick(st, 0.1).filter(e => e.type === 'spawn' && e.shop === 0).length;
  ok(Math.abs(spawns - rate * 100) <= 1, `spawn-Rate passt (${spawns} vs ${(rate * 100).toFixed(1)})`);
  ok(st.money === 0, 'spawn bringt kein Geld');
  const s = L.createState();
  s.shops[0].spawn = 0;
  const mq = L.maxQueue(s, 0);
  let acc = 0;
  for (let k = 0; k < mq + 3; k++) if (L.arrive(s, 0)) acc++;
  ok(acc === mq && s.shops[0].queue === mq, 'arrive bis maxQueue');
  ok(!L.arrive(s, 1), 'arrive ungebaut false');
  const st0 = L.serviceTime(s, 0);
  let ev = L.tick(s, st0 * 0.25);
  ok(ev.filter(e => e.type === 'sale').length === 0 && near(s.shops[0].progress, st0 * 0.25), 'progress waechst');
  s.shops[0].staff = 5;
  s.shops[0].level = 100;
  const st1 = L.serviceTime(s, 0);
  s.shops[0].progress = 0;
  ev = L.tick(s, 1);
  const sales = ev.filter(e => e.type === 'sale');
  const expected = Math.min(mq, Math.floor(5 / st1 + 1e-9));
  ok(sales.length === expected && sales.length > 1, `Mehrfachverkaeufe pro tick (${sales.length})`);
  ok(sales.every(e => e.shop === 0 && near(e.amount, L.saleValue(s, 0))) && near(s.money, sales.length * L.saleValue(s, 0)), 'sale-Betraege gutgeschrieben');
  ok(s.shops[0].sold === sales.length && near(s.lifetime, s.money), 'sold/lifetime');
  ok(s.shops[0].queue === mq - sales.length, 'queue verringert');
  const c = L.createState();
  c.shops[0].spawn = 0;
  L.arrive(c, 0);
  const m0 = c.money;
  L.tick(c, 1000);
  ok(c.shops[0].sold <= 1 && c.money - m0 <= L.saleValue(c, 0) + 1e-9, 'grosses dt auf 1 s gekappt');
  const e = L.createState();
  e.shops[0].spawn = 0;
  L.tick(e, 0.5);
  ok(e.shops[0].progress === 0, 'kein progress ohne queue');
}

function testTap() {
  const s = L.createState();
  s.shops[0].spawn = 0;
  const t = L.tapShop(s, 0);
  ok(t.boosted === false && near(t.tip, L.saleValue(s, 0) * 0.1) && near(s.money, t.tip), 'Trinkgeld bei leerer Schlange');
  const t2 = L.tapShop(s, 0);
  ok(t2.tip === 0 && t2.boosted === false, 'Trinkgeld-Abklingzeit');
  L.tick(s, 1);
  ok(L.tapShop(s, 0).tip > 0, 'Trinkgeld nach 1 s wieder');
  L.arrive(s, 0); L.arrive(s, 0);
  const st = L.serviceTime(s, 0);
  const b = L.tapShop(s, 0);
  ok(b.boosted && b.tip === 0 && near(s.shops[0].progress, st * 0.5), 'tap beschleunigt');
  for (let k = 0; k < 20; k++) L.tapShop(s, 0);
  ok(s.shops[0].progress <= st + 1e-12, 'tap nie mehr als aktueller Kunde');
  const ev = L.tick(s, 0.001);
  ok(ev.filter(e => e.type === 'sale').length === 1 && s.shops[0].queue === 1, 'nach Tap genau ein Verkauf');
  ok(L.tapShop(s, 3).boosted === false && L.tapShop(s, 3).tip === 0, 'tap ungebaut');
  const spam = L.createState(), honest = L.createState();
  const runner = (st, tapping) => {
    const walk = [];
    let t = 0;
    for (let k = 0; k < 6000; k++) {
      t += 0.1;
      for (const ev of L.tick(st, 0.1)) if (ev.type === 'spawn') walk.push([t + L.WALK_TIME, ev.shop]);
      while (walk.length && walk[0][0] <= t) L.arrive(st, walk.shift()[1]);
      if (tapping) for (let q = 0; q < 2; q++) L.tapShop(st, 0);
    }
    return st.lifetime;
  };
  const a = runner(honest, false), b2 = runner(spam, true);
  info(`Tap-Spam 20/s ueber 10 min: ${b2.toFixed(1)} vs ehrlich ${a.toFixed(1)} (Faktor ${(b2 / a).toFixed(2)})`);
  ok(b2 >= a && b2 < a * 2.5, 'Tap-Spam hoechstens maessiger Bonus (begrenzt durch Kundenzustrom)');
}

function testDistrictsAds() {
  const s = L.createState();
  ok(!L.unlockDistrict(s) && s.districts === 1, 'Stadtteil ohne Geld nicht');
  const p1 = L.population(s);
  const r1 = L.arrivalRate(s, 0);
  s.money = L.districtCost(s);
  ok(L.unlockDistrict(s) && s.districts === 2 && s.money === 0, 'Stadtteil 2 freischalten');
  ok(L.population(s) > p1 && L.arrivalRate(s, 0) > r1, 'Population/Zustrom steigt');
  ok(!L.canBuild(s, 6) && shopsUnlocked(s) === 6, 'Reihenfolge: Neustadt noch gesperrt');
  s.money = 1e30;
  ok(L.unlockDistrict(s) && L.unlockDistrict(s) && s.districts === 4, 'alle Stadtteile');
  ok(L.districtCost(s) === Infinity && !L.unlockDistrict(s) && s.districts === 4, 'kein 5. Stadtteil');
  ok(L.canBuild(s, 11) && L.build(s, 11), 'Raumfahrt-Shop baubar');
  const a = L.createState();
  const r0 = L.arrivalRate(a, 0);
  const ac = L.adCost(a);
  ok(ac > 0 && !L.buyAds(a), 'Werbung ohne Geld nicht');
  a.money = ac;
  ok(L.buyAds(a) && a.ads === 1 && a.money === 0 && L.arrivalRate(a, 0) > r0 && L.adCost(a) > ac, 'Werbung kaufen');
  const m = rich(1e300);
  while (L.buyAds(m));
  ok(Number.isFinite(m.ads) && L.adCost(m) === Infinity && L.arrivalRate(m, 0) <= L.ARRIVAL_MAX, 'Werbung begrenzt, Zustrom gekappt');
}
function shopsUnlocked(s) { return L.SHOPS.filter((_, i) => L.SHOPS[i].district < s.districts).length; }

function testOffline() {
  const s = L.createState();
  s.shops[0].level = 30;
  s.shops[0].queue = 3; s.shops[0].progress = 0.2; s.shops[0].spawn = 0.7;
  const ips = L.incomePerSecond(s);
  ok(ips > 0, 'incomePerSecond > 0');
  const m = L.applyOffline(s, 100);
  ok(near(m, ips * 100 * 0.5) && near(s.money, m) && near(s.lifetime, m), 'Offline 50 %');
  ok(s.shops[0].queue === 0 && s.shops[0].progress === 0 && s.shops[0].spawn === 0, 'Offline setzt queue/progress/spawn zurueck');
  const s2 = L.createState();
  ok(near(L.applyOffline(s2, 1e9), L.incomePerSecond(s2) * L.OFFLINE_CAP * 0.5), 'Offline gekappt');
  ok(L.applyOffline(L.createState(), -5) === 0 && L.applyOffline(L.createState(), NaN) === 0 && L.applyOffline(L.createState(), Infinity) === 0, 'Offline ungueltige Sekunden 0');
  const s3 = L.createState();
  ok(near(L.incomePerSecond(s3), Math.min(L.arrivalRate(s3, 0), 1 / L.serviceTime(s3, 0)) * L.saleValue(s3, 0)), 'incomePerSecond Formel');
}

function testSerialize() {
  const s = rich(L.districtCost(L.createState()) + 0.5);
  L.unlockDistrict(s);
  s.money = 1e6;
  L.build(s, 1); L.build(s, 3); L.upgrade(s, 0, 20); L.hireStaff(s, 0); L.buyAds(s);
  s.shops[0].queue = 3; s.shops[0].sold = 42; s.lifetime = 2e6;
  const raw = L.serialize(s);
  ok(typeof raw === 'string', 'serialize string');
  const d = L.deserialize(raw);
  ok(d && d.money === s.money && d.lifetime === s.lifetime && d.districts === 2 && d.ads === 1 && d.shops[0].level === 21 && d.shops[0].staff === 2 && d.shops[3].level === 1 && d.shops[0].sold === 42, 'Roundtrip');
  ok(d.shops.every(x => x.queue === 0 && x.progress === 0 && x.spawn === 0), 'queue/progress/spawn nach Laden 0');
  ok(sane(d), 'Roundtrip sane');
  const bad = ['', '{', 'null', '42', '"x"', '[]', 'true', '{"version":2}', undefined, null, '{"__proto__":{"x":1}}'];
  ok(bad.every(b => L.deserialize(b) === null), 'kaputte Eingaben -> null');
  const evil = L.deserialize(JSON.stringify({ version: 1, money: -5, lifetime: 'x', districts: 99, ads: -3, shops: [{ level: -1, staff: 99 }, { level: 1e9, staff: 0 }, 'x', null, { level: NaN }], lastSaved: 1e20 }));
  ok(evil && sane(evil) && evil.money === 0 && evil.districts === 4 && evil.ads === 0 && evil.shops[0].level === 1 && evil.shops[0].staff === 5, 'boesartige Werte korrigiert');
  ok(evil.shops[1].level === L.MAX_LEVEL && evil.shops[1].staff === 1 && evil.lastSaved <= Date.now(), 'riesige Werte gekappt');
  const locked = L.deserialize(JSON.stringify({ version: 1, money: 10, lifetime: 10, districts: 1, ads: 0, shops: L.SHOPS.map(() => ({ level: 5, staff: 2, queue: 9, progress: 9, sold: 1 })), lastSaved: 0 }));
  ok(locked && locked.shops.slice(3).every(x => x.level === 0 && x.staff === 0) && locked.shops[2].level === 5 && sane(locked), 'Laden in gesperrtem Stadtteil entfernt');
  const few = L.deserialize(JSON.stringify({ version: 1, money: 1e400, districts: 2.7, shops: [{ level: 0 }] }));
  ok(few && few.shops.length === 12 && few.shops[0].level === 1 && few.districts === 2 && few.money === 0 && sane(few), 'fehlende Laeden/Infinity korrigiert');
  const strs = L.deserialize(JSON.stringify({ version: 1, money: '100', districts: '3', shops: [{ level: '50', staff: '3' }] }));
  ok(strs && strs.money === 0 && strs.districts === 1 && strs.shops[0].level === 1, 'Strings statt Zahlen abgelehnt');
}

function testFormat() {
  const f = L.format;
  eq(f(0), '0', 'format 0'); eq(f(999), '999', 'format 999'); eq(f(999.99), '999', 'format 999.99 abgerundet');
  eq(f(999.2, true), '1,00 Tsd.', 'format 999.2 aufgerundet'); eq(f(999.5, true), '1,00 Tsd.', 'format 999.5 auf -> Tsd.');
  eq(f(1000), '1,00 Tsd.', 'format 1000'); eq(f(1234), '1,23 Tsd.', 'format 1234'); eq(f(1239, true), '1,24 Tsd.', 'format 1239 auf');
  eq(f(1239), '1,23 Tsd.', 'format 1239 ab'); eq(f(4.5e6), '4,50 Mio.', 'format 4,5 Mio.'); eq(f(999999), '999,99 Tsd.', 'format 999999 ab');
  eq(f(999999, true), '1,00 Mio.', 'format 999999 auf'); eq(f(2.5e9), '2,50 Mrd.', 'format Mrd.'); eq(f(7e12), '7,00 Bio.', 'format Bio.');
  eq(f(1.15e3), '1,15 Tsd.', 'format 1150 Rundungsfehler'); eq(f(1.15e3, true), '1,15 Tsd.', 'format 1150 auf exakt');
  eq(f(NaN), '0', 'format NaN'); eq(f(Infinity), '∞', 'format Infinity'); eq(f(undefined), '0', 'format undefined');
  eq(f(0.7), '0', 'format 0.7 ab'); eq(f(0.2, true), '1', 'format 0.2 auf'); eq(f(-1500), '-1,50 Tsd.', 'format negativ');
  ok(/e\d+$/.test(f(1e40)) && f(1e300).length < 16, 'format riesig: ' + f(1e40));
  let mono = true, prev = -1;
  for (let e = 0; e < 60; e += 0.37) { const v = Math.pow(10, e); const s = f(v); if (!s || s.includes('NaN') || s.includes('undefined')) mono = false; prev = v; }
  ok(mono, 'format ohne NaN/undefined bis 1e60');
  const t = L.formatTime;
  eq(t(0.5), '0,5 s', 'formatTime 0,5 s'); eq(t(12), '12 s', 'formatTime 12 s'); eq(t(185), '3 min 5 s', 'formatTime 3 min 5 s');
  eq(t(7800), '2 h 10 min', 'formatTime 2 h 10 min'); eq(t(5), '5 s', 'formatTime 5 s'); eq(t(120), '2 min', 'formatTime 2 min');
  eq(t(0), '0 s', 'formatTime 0'); eq(t(NaN), '0 s', 'formatTime NaN'); eq(t(-3), '0 s', 'formatTime negativ'); eq(t(Infinity), '∞', 'formatTime Infinity');
  eq(t(9.99), '10 s', 'formatTime 9,99'); eq(t(59.5), '1 min', 'formatTime 59,5'); eq(t(3600), '1 h', 'formatTime 1 h');
}

function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function testFuzz() {
  const rnd = mulberry(1234);
  let good = true, steps = 0;
  for (let run = 0; run < 30 && good; run++) {
    let s = L.createState();
    s.money = Math.pow(10, rnd() * 12);
    for (let k = 0; k < 1500; k++) {
      steps++;
      const i = Math.floor(rnd() * 14) - 1;
      const a = Math.floor(rnd() * 12);
      if (a === 0) L.build(s, i);
      else if (a === 1) L.upgrade(s, i, Math.floor(rnd() * 30) - 3);
      else if (a === 2) L.hireStaff(s, i);
      else if (a === 3) L.unlockDistrict(s);
      else if (a === 4) L.buyAds(s);
      else if (a === 5) L.arrive(s, i);
      else if (a === 6) L.tapShop(s, i);
      else if (a === 7) L.tick(s, [0.016, 0.1, 1, 5, -1, NaN, 0][Math.floor(rnd() * 7)]);
      else if (a === 8) { const n = L.maxUpgrades(s, i); if (n) L.upgrade(s, i, n); }
      else if (a === 9) s.money += Math.pow(10, rnd() * 15);
      else if (a === 10 && rnd() < 0.05) { s = L.deserialize(L.serialize(s)); if (!s) { good = false; break; } }
      else if (a === 11 && rnd() < 0.02) L.applyOffline(s, rnd() * 1e5);
      for (const fn of [L.arrivalRate, L.serviceTime, L.saleValue, L.upgradeCost, L.staffCost, L.buildCost]) { const v = fn(s, Math.max(0, i)); if (Number.isNaN(v) || v < 0) good = false; }
      if (!Number.isFinite(L.incomePerSecond(s)) || !sane(s)) { good = false; break; }
    }
  }
  ok(good, `Fuzz ${steps} Schritte ohne NaN/negative Werte`);
}

export function simulate(maxT = 7200) {
  const st = L.createState();
  const dt = 0.1, walk = [];
  let t = 0, firstBuy = -1, lastBuy = 0, lastPossible = 0, maxGap = 0, maxGapAt = 0, maxBuyGap = 0, maxWalk = 0, maxWalkLate = 0, buys = 0, lost = 0, arrived = 0, hires = 0, hires30 = -1;
  const unlock = [0];
  const snaps = [];
  const gain = (mut, undo) => { const b = L.incomePerSecond(st); mut(); const a = L.incomePerSecond(st); undo(); return a - b; };
  const plan = () => {
    const o = [];
    let staff = null;
    for (let i = 0; i < 12; i++) {
      const s = st.shops[i];
      if (s.level === 0) { if (L.SHOPS[i].district < st.districts) o.push({ cost: L.buildCost(st, i), ratio: Infinity, act: () => L.build(st, i) }); continue; }
      const cu = L.upgradeCost(st, i, 1);
      if (Number.isFinite(cu)) o.push({ cost: cu, ratio: gain(() => s.level++, () => s.level--) / cu, act: () => L.upgrade(st, i, 1) });
      const cs = L.staffCost(st, i);
      if (Number.isFinite(cs)) {
        const r = gain(() => s.staff++, () => s.staff--) / cs;
        if (!staff || r > staff.ratio) staff = { cost: cs, ratio: r, act: () => L.hireStaff(st, i), staff: true };
      }
    }
    const cd = L.districtCost(st);
    if (Number.isFinite(cd)) o.push({ cost: cd, ratio: Infinity, act: () => L.unlockDistrict(st) });
    const ca = L.adCost(st);
    if (Number.isFinite(ca)) o.push({ cost: ca, ratio: gain(() => st.ads++, () => st.ads--) / ca, act: () => L.buyAds(st) });
    o.sort((x, y) => x.cost - y.cost);
    const cheapest = Math.min(o.length ? o[0].cost : Infinity, staff ? staff.cost : Infinity);
    let target = o[0] || staff;
    if (staff && target && staff.ratio > target.ratio) target = staff;
    return { target, cheapest };
  };
  let p = plan();
  let nextSnap = 60;
  let finite = true, neg = false;
  while (t < maxT) {
    t += dt;
    for (const ev of L.tick(st, dt)) if (ev.type === 'spawn') walk.push([t + L.WALK_TIME, ev.shop]);
    while (walk.length && walk[0][0] <= t) { if (L.arrive(st, walk.shift()[1])) arrived++; else lost++; }
    maxWalk = Math.max(maxWalk, walk.length);
    if (t > 1800) maxWalkLate = Math.max(maxWalkLate, walk.length);
    if (st.money >= p.cheapest) lastPossible = t;
    else if (t <= 1800 && t - lastPossible > maxGap) { maxGap = t - lastPossible; maxGapAt = t; }
    for (let g = 0; g < 50 && p.target && st.money >= p.target.cost; g++) {
      const d = st.districts;
      p.target.act();
      if (p.target.staff) hires++;
      buys++;
      if (st.districts > d) unlock.push(t);
      if (firstBuy < 0) firstBuy = t;
      if (t <= 1800) maxBuyGap = Math.max(maxBuyGap, t - lastBuy);
      lastBuy = t;
      p = plan();
    }
    if (hires30 < 0 && t >= 1800) hires30 = hires;
    if (t >= nextSnap) {
      nextSnap += t < 600 ? 60 : t < 3600 ? 300 : 900;
      snaps.push({ t, money: st.money, ips: L.incomePerSecond(st), cps: L.customersPerSecond(st), d: st.districts, ads: st.ads, levels: st.shops.map(s => s.level).join('/'), staff: st.shops.map(s => s.staff).join('') });
    }
    if (!Number.isFinite(st.money) || !Number.isFinite(st.lifetime)) finite = false;
    if (st.money < 0) neg = true;
  }
  return { st, firstBuy, maxGap, maxGapAt, maxBuyGap, unlock, maxWalk, maxWalkLate, buys, hires, hires30, lost, arrived, snaps, finite, neg, sane: sane(st) };
}
function testBalance() {
  const r = simulate(4 * 3600);
  const m = x => (x / 60).toFixed(1) + ' min';
  info(`Simulation 4 h: erster Kauf nach ${r.firstBuy.toFixed(1)} s, laengste Zeit ohne moeglichen Kauf (0-30 min) ${r.maxGap.toFixed(1)} s bei ${m(r.maxGapAt)}, laengste Pause zwischen Kaeufen ${r.maxBuyGap.toFixed(1)} s, Kaeufe ${r.buys}`);
  info(`Mitarbeiter eingestellt: ${r.hires30} nach 30 min, ${r.hires} nach 4 h`);
  info(`Stadtteile freigeschaltet nach: ${r.unlock.slice(1).map(m).join(', ')}`);
  info(`Kunden unterwegs max ${r.maxWalk} (nach 30 min ${r.maxWalkLate}), angekommen ${r.arrived}, abgewiesen ${r.lost}`);
  for (const s of r.snaps) info(`t=${m(s.t)} Geld=${L.format(s.money)} Einnahmen/s=${L.format(s.ips)} Kunden/s=${s.cps.toFixed(2)} (unterwegs ~${(s.cps * L.WALK_TIME).toFixed(0)}) Stadtteile=${s.d} Werbung=${s.ads} Stufen=${s.levels} Personal=${s.staff}`);
  const ips = d => { const s = r.snaps.find(x => x.d === d); return s ? s.ips : 0; };
  info(`Einnahmen/s beim ersten Snapshot je Stadtteil: ${[1, 2, 3, 4].map(d => L.format(ips(d))).join(' -> ')}`);
  ok(r.firstBuy >= 5 && r.firstBuy <= 15, 'erster Kauf in 5-15 s');
  ok(r.maxGap <= 90, 'max. 90 s ohne Kauf in den ersten 30 min');
  ok(r.unlock[1] >= 180 && r.unlock[1] <= 480, 'Stadtteil 2 nach 3-8 min');
  ok(r.unlock[2] >= 900 && r.unlock[2] <= 1800, 'Stadtteil 3 nach 15-30 min');
  ok(r.unlock[3] >= 2700 && r.unlock[3] <= 5400, 'Stadtteil 4 nach 45-90 min');
  ok(ips(2) > ips(1) && ips(3) > ips(2) * 2 && ips(4) > ips(3) * 2, 'Einnahmen wachsen je Stadtteil');
  const last = r.snaps[r.snaps.length - 1];
  ok(last.cps * L.WALK_TIME < 60 && r.maxWalk < 70, 'Kunden unterwegs < ~60');
  ok(r.finite && !r.neg && r.sane, 'Werte endlich, nichts negativ (4 h)');
  ok(r.hires30 >= 3, 'Sim stellt in 30 min mehrere Mitarbeiter ein');
  const r2 = simulate(12 * 3600);
  info(`Simulation 12 h: Geld=${L.format(r2.st.money)} Einnahmen/s=${L.format(L.incomePerSecond(r2.st))} Kunden/s=${L.customersPerSecond(r2.st).toFixed(2)} Stufen=${r2.st.shops.map(s => s.level).join('/')} Werbung=${r2.st.ads}`);
  ok(r2.finite && !r2.neg && r2.sane && Number.isFinite(L.incomePerSecond(r2.st)), 'Werte endlich nach 12 h');
}

const tests = [testApi, testCosts, testMilestones, testTick, testTap, testDistrictsAds, testOffline, testSerialize, testFormat, testFuzz, testBalance];
for (const t of tests) {
  try { t(); } catch (e) { failed++; out.push(`FAIL ${t.name} wirft: ${e && e.stack || e}`); }
}
out.push(`RESULT: ${passed} passed, ${failed} failed`);
document.body.textContent = out.join('\n');
