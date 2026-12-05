/**
 * src/lib/booking-draft.ts — kirish paytida bron tanlovi yo'qolmasligi.
 * Ishlatish: npm run test:unit
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const srcLib = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'lib');
const {
  cleanDraft, draftToQuery, draftFromQuery, stripDraftQuery, saveDraft, readDraft, clearDraft,
  DRAFT_KEY, DRAFT_TTL_MS,
} = await import(pathToFileURL(join(srcLib, 'booking-draft.ts')).href);

let passed = 0;
const test = (name, fn) => {
  fn();
  console.log(`  ok  ${name}`);
  passed++;
};

/** Brauzer xotirasining o'rnini bosuvchi oddiy Map. */
const memStore = () => {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    raw: m,
  };
};
/** Yopiq xotira (Safari maxfiy rejimi kabi): har murojaat xato. */
const brokenStore = {
  getItem: () => { throw new Error('SecurityError'); },
  setItem: () => { throw new Error('QuotaExceededError'); },
  removeItem: () => { throw new Error('SecurityError'); },
};

const full = { docId: 'ashurov', date: '2026-12-07', time: '10:00', serviceId: 'uzi-1' };

console.log('Bron tanlovi (kirish paytida):');

test('manzil orqali to\'liq aylanadi', () => {
  const q = draftToQuery(full);
  assert.equal(q, 'bron=ashurov&kun=2026-12-07&vaqt=10%3A00&xizmat=uzi-1');
  assert.deepEqual(draftFromQuery(`?${q}`), full);
});

test('asosiy qabul (main) manzilga yozilmaydi, o\'qilganda main bo\'ladi', () => {
  const q = draftToQuery({ ...full, serviceId: 'main' });
  assert.ok(!q.includes('xizmat'));
  assert.equal(draftFromQuery(`?${q}`).serviceId, 'main');
});

test('bron yo\'q yoki buzuq — null; buzuq kun/vaqt tashlanadi', () => {
  assert.equal(draftFromQuery('?lang=ru'), null);
  assert.equal(draftFromQuery('?bron=<script>'), null);
  assert.equal(draftFromQuery('?bron='), null);
  const d = draftFromQuery('?bron=ashurov&kun=2026-13-40&vaqt=25:99');
  assert.deepEqual(d, { docId: 'ashurov', date: null, time: null, serviceId: 'main' });
  // Kunsiz vaqt ma'nosiz.
  assert.equal(draftFromQuery('?bron=ashurov&vaqt=10:00').time, null);
  assert.equal(cleanDraft({ docId: 'a', serviceId: 'x y' }).serviceId, 'main');
});

test('manzildan faqat bron parametrlari olib tashlanadi', () => {
  assert.equal(stripDraftQuery('?bron=a&kun=2026-12-07&vaqt=10:00&xizmat=s'), '');
  assert.equal(stripDraftQuery('?lang=ru&bron=a&vaqt=10:00'), '?lang=ru');
});

test('xotiraga yoziladi va o\'qiladi (sessionStorage birinchi)', () => {
  const ss = memStore();
  const ls = memStore();
  saveDraft(full, 1000, [ss, ls]);
  assert.ok(ss.raw.has(DRAFT_KEY) && ls.raw.has(DRAFT_KEY), 'ikkala xotiraga');
  assert.deepEqual(readDraft(2000, [ss, ls]), full);
  // sessionStorage bo'sh (yangi oyna) — localStorage'dan.
  ss.raw.clear();
  assert.deepEqual(readDraft(2000, [ss, ls]), full);
});

test('eskirgan yoki buzuq yozuv tiklanmaydi', () => {
  const ls = memStore();
  saveDraft(full, 1000, [ls]);
  assert.equal(readDraft(1000 + DRAFT_TTL_MS + 1, [ls]), null, '30 daqiqadan eski');
  ls.setItem(DRAFT_KEY, '{buzuq');
  assert.equal(readDraft(2000, [ls]), null);
  ls.setItem(DRAFT_KEY, JSON.stringify({ docId: 'a' }));
  assert.equal(readDraft(2000, [ls]), null, 'vaqt belgisisiz');
});

test('xotira yopiq bo\'lsa xato chiqmaydi', () => {
  const ls = memStore();
  saveDraft(full, 1000, [brokenStore, ls]);
  assert.deepEqual(readDraft(2000, [brokenStore, ls]), full);
  clearDraft([brokenStore, ls]);
  assert.equal(readDraft(2000, [brokenStore, ls]), null);
});

test('shaxsiy ma\'lumot yozilmaydi — faqat shifokor, kun, vaqt, xizmat', () => {
  const ls = memStore();
  saveDraft({ ...full, phone: '+998901234567', name: 'Aziza' }, 1000, [ls]);
  const stored = JSON.parse(ls.getItem(DRAFT_KEY));
  assert.deepEqual(Object.keys(readDraft(2000, [ls])).sort(), ['date', 'docId', 'serviceId', 'time']);
  assert.deepEqual(Object.keys(stored).sort(), ['date', 'docId', 'serviceId', 't', 'time']);
});

console.log(`\n${passed} ta tekshiruv o'tdi.`);
