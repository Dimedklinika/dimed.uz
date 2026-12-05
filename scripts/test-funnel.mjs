/**
 * Bron voronkasi (10-vazifa): /api/funnel va /api/admin-funnel.
 *
 * Soxta DynamoDB (`fake-dynamo.mjs`) bilan — AWS kerak emas.
 * Ishlatish: node --experimental-strip-types scripts/test-funnel.mjs
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const fnDir = join(root, 'netlify', 'functions');

process.env.SESSION_SECRET = 'test-secret-kamida-32-belgi-boladi!!';
process.env.DIMED_TABLE_PREFIX = 'test';
process.env.DIMED_AWS_REGION = 'eu-central-1';
process.env.AWS_ACCESS_KEY_ID = 'test';
process.env.AWS_SECRET_ACCESS_KEY = 'test';
process.env.TELEGRAM_BOT_TOKEN = 'test-bot-token';
process.env.ADMIN_TELEGRAM_IDS = '424242';

const { startFakeDynamo, stopFakeDynamo, seed, tableOf } = await import('./fake-dynamo.mjs');
process.env.DIMED_DYNAMO_ENDPOINT = await startFakeDynamo();

// Telegram (log-bot) chaqiruvlari tarmoqqa chiqmasin.
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  if (String(input).includes('api.telegram.org')) return new Response('{"ok":true}', { status: 200 });
  return realFetch(input, init);
};

const load = (name) => import(pathToFileURL(join(fnDir, name)).href).then((m) => m.default);
const lib = (name) => import(pathToFileURL(join(fnDir, 'lib', name)).href);

const funnel = await load('funnel.ts');
const adminFunnel = await load('admin-funnel.ts');
const { createSessionCookie } = await lib('session.ts');
const { toTashkent, addDays } = await lib('time.ts');
const { cleanFunnelSteps, FUNNEL_STEPS, FUNNEL_IDS } = await lib('funnel.ts');

const BASE = 'https://dimed.uz';
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148';
const beacon = (body, headers = {}) =>
  funnel(
    new Request(`${BASE}/api/funnel`, {
      method: 'POST',
      // sendBeacon matnni text/plain qilib yuboradi.
      headers: { 'content-type': 'text/plain;charset=UTF-8', 'user-agent': UA, 'sec-fetch-site': 'same-origin', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
    {},
  );
const adminCookie = createSessionCookie({ phone: '+998900424242', userId: '424242' }).split(';')[0];
const patientCookie = createSessionCookie({ phone: '+998901234567', userId: '777' }).split(';')[0];
const adminGet = (qs = '', cookie = adminCookie) =>
  adminFunnel(new Request(`${BASE}/api/admin-funnel${qs}`, { headers: cookie ? { cookie } : {} }), {});

const today = toTashkent(new Date()).dateKey;
const row = (day) => tableOf('test_funnel').get(`booking|${day}`) ?? [...tableOf('test_funnel').values()].find((r) => r.day === day);

let passed = 0;
const test = async (name, fn) => {
  await fn();
  console.log(`  ok  ${name}`);
  passed++;
};

console.log('Bron voronkasi:');

await test('qadam nomlari: faqat ma\'lumlari, takrorsiz', async () => {
  assert.deepEqual(cleanFunnelSteps(['step_1_bolim', 'step_1_bolim', 'x', 5, 'login_ok']), ['step_1_bolim', 'login_ok']);
  assert.deepEqual(cleanFunnelSteps('step_1_bolim'), []);
  assert.deepEqual(cleanFunnelSteps(new Array(100).fill('step_1_bolim')), [], 'haddan ortiq uzun ro\'yxat');
  assert.equal(FUNNEL_STEPS.length, 6);
  assert.ok(FUNNEL_IDS.includes('step_5_tasdiq') && FUNNEL_IDS.includes('step_6_bron'));
});

await test('hodisa kunlik sanoqni bittaga oshiradi — bitta yozuv, shaxsiy ma\'lumotsiz', async () => {
  let res = await beacon({ steps: ['step_1_bolim', 'step_2_shifokor', 'step_3_vaqt'] });
  assert.equal(res.status, 204);
  res = await beacon({ steps: ['step_1_bolim', 'login_shown'], phone: '+998901234567', name: 'Aziza' });
  assert.equal(res.status, 204);

  const item = row(today);
  assert.ok(item, 'bugungi yozuv bo\'lishi kerak');
  assert.equal(item.step_1_bolim, 2);
  assert.equal(item.step_2_shifokor, 1);
  assert.equal(item.step_3_vaqt, 1);
  assert.equal(item.login_shown, 1);
  assert.ok(item.expires_at > Date.now() / 1000 + 300 * 86400, 'TTL ~400 kun');
  const keys = Object.keys(item).sort();
  assert.deepEqual(
    keys,
    ['day', 'expires_at', 'funnel', 'login_shown', 'step_1_bolim', 'step_2_shifokor', 'step_3_vaqt'],
    'telefon, ism, IP yoki brauzer belgisi yozilmaydi',
  );
});

await test('noma\'lum qadam, bot, begona sayt va buzuq so\'rov sanalmaydi', async () => {
  const before = { ...row(today) };
  assert.equal((await beacon({ steps: ['hacked', 'step_9'] })).status, 204);
  assert.equal((await beacon({ steps: ['step_4_bemor'] }, { 'user-agent': 'Googlebot/2.1' })).status, 204);
  assert.equal((await beacon({ steps: ['step_4_bemor'] }, { 'user-agent': 'Mozilla/5.0 HeadlessChrome/120' })).status, 204);
  assert.equal(
    (await beacon({ steps: ['step_4_bemor'] }, { 'sec-fetch-site': 'cross-site', origin: 'https://evil.example' })).status,
    403,
  );
  assert.equal((await beacon('{buzuq')).status, 400);
  assert.equal((await beacon('x'.repeat(5000))).status, 413);
  assert.deepEqual(row(today), before, 'sanoq o\'zgarmagan');

  const get = await funnel(new Request(`${BASE}/api/funnel`), {});
  assert.equal(get.status, 405);
});

await test('admin: kirmaganga 401, bemorga 403 (Telegram ID bilan)', async () => {
  assert.equal((await adminGet('', '')).status, 401);
  const res = await adminGet('', patientCookie);
  assert.equal(res.status, 403);
  assert.equal((await res.json()).telegramId, '777');
});

await test('admin: oraliq bo\'yicha jami va kunlar, foiz uchun tartibli qadamlar', async () => {
  const kecha = addDays(today, -1);
  const uzoq = addDays(today, -40);
  seed('test_funnel', `booking|${kecha}`, {
    funnel: 'booking', day: kecha, step_1_bolim: 10, step_2_shifokor: 6, step_3_vaqt: 5, step_4_bemor: 4,
    step_5_tasdiq: 3, step_6_bron: 2, login_shown: 3, login_ok: 2,
  });
  seed('test_funnel', `booking|${uzoq}`, { funnel: 'booking', day: uzoq, step_1_bolim: 99 });

  const res = await adminGet();
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.to, today);
  assert.equal(data.from, addDays(today, -29), 'standart — oxirgi 30 kun');
  assert.deepEqual(data.steps.map((s) => s.id), FUNNEL_STEPS.map((s) => s.id));
  assert.equal(data.totals.step_1_bolim, 12, '40 kun oldingisi kirmaydi');
  assert.equal(data.totals.step_6_bron, 2);
  assert.equal(data.totals.login_ok, 2);
  assert.deepEqual(data.days.map((d) => d.day), [kecha, today], 'kunlar tartib bilan');
  assert.equal(data.days[0].counts.step_5_tasdiq, 3);
  assert.equal(data.days[1].counts.step_6_bron, 0, 'yo\'q qadam — 0');

  const wide = await (await adminGet(`?from=${uzoq}&to=${today}`)).json();
  assert.equal(wide.totals.step_1_bolim, 111);
});

await test('admin: noto\'g\'ri oraliq 400', async () => {
  assert.equal((await adminGet('?from=2026-13-01&to=2026-12-01')).status, 400);
  assert.equal((await adminGet(`?from=${today}&to=${addDays(today, -1)}`)).status, 400);
  assert.equal((await adminGet(`?from=${addDays(today, -400)}&to=${today}`)).status, 400);
});

stopFakeDynamo();
console.log(`\n${passed} ta voronka tekshiruvi o'tdi.`);
