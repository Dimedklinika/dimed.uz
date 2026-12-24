/**
 * Natija blankining ru/en tarjimasi — `src/data/analytes-i18n.ts`.
 *
 * Bemor natijani rus tilida ochganda ko'rsatkichlar o'zbekcha qolardi.
 * Shartlar:
 *   - bazadagi haqiqiy hujjatlarda uchraydigan nomlar va klinika
 *     katalogidagi hamma tahlil ikkala tilda bor;
 *   - o'zbekcha ko'rinish umuman o'zgarmaydi;
 *   - noma'lum matn 1C yozganidek qoladi (taxminiy tarjima yo'q).
 *
 * Ishlatish: node --experimental-strip-types scripts/test-analytes-i18n.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const load = (...path) => import(pathToFileURL(join(root, ...path)).href);
const { analyteName, biomaterialText, titleText, unitText, valueText } = await load('src', 'data', 'analytes-i18n.ts');
const { resultTitle } = await load('src', 'lib', 'result-title.ts');
const { REAL_DOCUMENTS } = await import('./real-analytes.mjs');
const analyses = JSON.parse(readFileSync(join(root, 'src', 'data', 'analyses.json'), 'utf8'));

let passed = 0;
const test = (name, fn) => {
  fn();
  console.log(`  ok  ${name}`);
  passed++;
};
const cyrillic = /[а-яё]/i;

console.log('Natija tarjimasi (ru/en):');

test('bazadagi hujjatlarning hamma ko\'rsatkichi ruscha va inglizcha', () => {
  for (const [panel, names] of Object.entries(REAL_DOCUMENTS)) {
    for (const name of names) {
      assert.match(analyteName(name, 'ru'), cyrillic, `${panel}: "${name}" ruscha emas`);
      // Lotinda bir xil yoziladigan so'zlar ("Albumin") bor — faqat kirill qolmasin.
      assert.doesNotMatch(analyteName(name, 'en'), cyrillic, `${panel}: "${name}" inglizcha emas`);
      assert.equal(analyteName(name, 'uz'), name);
    }
  }
});

test('server lug\'atidagi hamma o\'zbekcha chiqish tarjima qilinadi', () => {
  const src = readFileSync(join(root, 'netlify', 'functions', 'lib', 'analysis-dict.ts'), 'utf8');
  const block = src.slice(src.indexOf('const ANALYTES'), src.indexOf('const PANELS'));
  const names = [...block.matchAll(/^\s+(?:'[^']+'|[\p{L}\p{N}]+): '([^']+)',$/gmu)].map((m) => m[1]);
  assert.ok(names.length > 70, `lug'at o'qilmadi: ${names.length}`);
  for (const name of names) assert.match(analyteName(name, 'ru'), cyrillic, `"${name}" ruscha emas`);
});

test('katalogdagi hamma tahlil nomi (1C AnalysisName) tarjima qilinadi', () => {
  for (const { title } of analyses) {
    assert.match(titleText(title, 'ru'), cyrillic, `"${title}" ruscha emas`);
    assert.notEqual(titleText(title, 'ru'), title);
    assert.doesNotMatch(titleText(title, 'en'), cyrillic, `"${title}" inglizcha emas`);
    assert.equal(titleText(title, 'uz'), title);
  }
});

test('muhim ko\'rsatkichlar adashmaydi', () => {
  assert.equal(analyteName('Bogʻlangan bilirubin', 'ru'), 'Прямой (связанный) билирубин');
  assert.equal(analyteName('Bogʻlanmagan bilirubin', 'ru'), 'Непрямой (несвязанный) билирубин');
  assert.equal(analyteName("Eritrotsitlar o'zgarmagan", 'ru'), 'Эритроциты неизменённые');
  assert.equal(analyteName("Eritrotsitlar o'zgargan", 'ru'), 'Эритроциты изменённые');
  assert.equal(analyteName('Eritrotsitdagi gemoglobin konsentratsiyasi', 'en'), 'Mean cell haemoglobin concentration (MCHC)');
  assert.equal(analyteName('МНО', 'en'), 'INR', 'kirillcha yozilgani ham');
  assert.equal(analyteName('Trombin vaqti (nisbat)', 'ru'), 'Тромбиновое время (отношение)');
});

test('apostrof, katta harf, izoh va antitana turi nomni buzmaydi', () => {
  assert.equal(analyteName("TROMBOTSITLAR O'RTACHA HAJMI", 'ru'), 'Средний объём тромбоцитов (MPV)');
  assert.equal(analyteName('Leykotsitlar (siydikda)', 'ru'), 'Лейкоциты (в моче)');
  assert.equal(analyteName('Leykotsitlar (X-usul)', 'ru'), 'Лейкоциты (X-usul)');
  assert.equal(analyteName('Toksoplazmoz IgG', 'ru'), 'Токсоплазмоз IgG');
});

test('noma\'lum yoki ikki ma\'noli nom asl holida', () => {
  assert.equal(analyteName('Yangi koʻrsatkich', 'ru'), 'Yangi koʻrsatkich');
  assert.equal(analyteName('Qizamiq IgG', 'ru'), 'Qizamiq IgG'); // корь yoki краснуха — laboratoriya aytadi
});

test('matnli qiymat tarjima qilinadi, son o\'zgarmaydi', () => {
  assert.equal(valueText('manfiy', 'ru'), 'отрицательный');
  assert.equal(valueText('Musbat (++)', 'ru'), 'положительный (++)');
  assert.equal(valueText('manfiy (-)', 'en'), 'negative (-)');
  assert.equal(valueText("0-2 ko'rish maydonida", 'ru'), '0-2 в поле зрения');
  assert.equal(valueText('120 – 160 g/L', 'ru'), '120 – 160 г/л');
  for (const same of ['132', '6,2', '<0.5', '3.9 — 5.6', '1:20', '+', '1+', '—']) assert.equal(valueText(same, 'ru'), same);
});

test('noma\'lum ibora bo\'laklab tarjima qilinmaydi', () => {
  for (const same of ['manfiy emas', 'musbat, qayta tekshirish', 'toʻq sariq', '2 kundan keyin']) {
    assert.equal(valueText(same, 'ru'), same);
    assert.equal(valueText(same, 'en'), same);
  }
});

test('birliklar; g/L (gramm) va G/L (10⁹) aralashmaydi', () => {
  assert.equal(unitText('g/L', 'ru'), 'г/л');
  assert.equal(unitText('G/L', 'ru'), 'G/L');
  assert.equal(unitText('mkmol/l', 'ru'), 'мкмоль/л');
  assert.equal(unitText('µmol/L', 'ru'), 'мкмоль/л');
  assert.equal(unitText('mkmol/l', 'en'), 'µmol/L');
  assert.equal(unitText('10^9/L', 'ru'), '10^9/л');
  assert.equal(unitText('%', 'ru'), '%');
  assert.equal(unitText('mkmol/l', 'uz'), 'mkmol/l');
});

test('biomaterial va sarlavha', () => {
  assert.equal(biomaterialText('Qon', 'ru'), 'Кровь');
  assert.equal(biomaterialText('Boshqa', 'ru'), 'Boshqa');
  assert.equal(titleText('Kalsiy, Temir', 'ru'), 'Кальций, Железо');
  assert.equal(titleText('Kalsiy, Nomaʼlum', 'ru'), 'Kalsiy, Nomaʼlum');
  assert.equal(resultTitle({ title: 'Umumiy qon tahlili Leykoformula bilan' }, 'ru'), 'Общий анализ крови с лейкоформулой');
  assert.equal(resultTitle({ title: 'Umumiy qon tahlili', titleKey: 'panel.cbc' }, 'ru'), 'Общий анализ крови');
});

console.log(`\n${passed} ta tekshiruv o'tdi.`);
