/**
 * Bosh sahifadagi shifokorlar build paytida bazadan olinadimi — testlar.
 *
 * - `mergeDoctors` / `hoursFrom`: bazadagi yozuv saytdagi kartaga to'g'ri
 *   o'giriladi (faolsiz yashiriladi, rasm tartibi, tarjima, tartib).
 * - `loadSiteDoctors`: soxta DynamoDB'dan o'qiydi; baza yiqilsa repodagi
 *   ro'yxatga qaytadi.
 * - `--build`: soxta baza bilan `astro build` qilib, admin panelda qo'shilgan
 *   shifokor tayyor HTML'da (karta + schema.org) borligini tekshiradi.
 *
 * Ishlatish: node --experimental-strip-types scripts/test-site-doctors.mjs [--build]
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));

process.env.DIMED_TABLE_PREFIX = 'test';
process.env.DIMED_AWS_REGION = 'eu-central-1';
process.env.AWS_ACCESS_KEY_ID = 'test';
process.env.AWS_SECRET_ACCESS_KEY = 'test';

const { mergeDoctors, hoursFrom, loadSiteDoctors, PLACEHOLDER_PHOTO } = await import(
  pathToFileURL(join(root, 'src', 'lib', 'site-doctors.ts')).href
);
const { doctors: repoDoctors } = await import(pathToFileURL(join(root, 'src', 'data', 'doctors.ts')).href);

let passed = 0;
const test = async (name, fn) => {
  await fn();
  passed++;
  console.log(`  ✓ ${name}`);
};

const NEW_DOCTOR = {
  doctor_id: 'boboyarova',
  name: 'Boboyarova Firuza',
  job: 'Ginekolog',
  dept_id: 'ginekologiya',
  shifts: [
    { start: '09:00', end: '12:00' },
    { start: '13:00', end: '15:00' },
  ],
  workdays: [1, 2, 3, 4, 5],
  slot_minutes: 30,
  price: 80000,
  active: true,
};

console.log('site-doctors:');

await test('hoursFrom — ketma-ket kunlar, yakshanba oxirida, uzilgan kunlar', () => {
  assert.equal(hoursFrom([1, 2, 3, 4, 5, 6], [{ start: '08:30', end: '12:30' }, { start: '13:30', end: '16:00' }]), 'Du–Sh · 08:30–16:00');
  assert.equal(hoursFrom([0, 1, 2, 3, 4, 5, 6], [{ start: '16:00', end: '22:00' }]), 'Du–Ya · 16:00–22:00');
  assert.equal(hoursFrom([1, 3, 5], [{ start: '09:00', end: '13:00' }]), 'Du, Ch, Ju · 09:00–13:00');
  assert.equal(hoursFrom([2], [{ start: '09:00', end: '13:00' }]), 'Se · 09:00–13:00');
  assert.equal(hoursFrom([1], []), '');
});

await test('bazadagi yangi shifokor kartaga o‘giriladi', () => {
  const [d] = mergeDoctors([NEW_DOCTOR]);
  assert.equal(d.id, 'boboyarova');
  assert.equal(d.name, 'Boboyarova Firuza');
  assert.equal(d.deptId, 'ginekologiya');
  assert.equal(d.job_ru, 'Ginekolog'); // tarjimasi yo'q — o'zbekchasi
  assert.equal(d.hours, 'Du–Ju · 09:00–15:00');
  assert.equal(d.slotMinutes, 30);
  assert.equal(d.photo, PLACEHOLDER_PHOTO);
  assert.equal(d.ageGroup, 'all');
});

await test('rasm: admin yuklagani → bazadagi → repodagi', () => {
  const repo = repoDoctors.find((r) => r.id === 'narimbetov');
  const row = { doctor_id: 'narimbetov', name: repo.name, job: repo.job, dept_id: repo.deptId, shifts: repo.shifts, workdays: repo.workdays };
  assert.equal(mergeDoctors([row])[0].photo, repo.photo);
  assert.equal(mergeDoctors([{ ...row, photo: '/media/x.webp' }])[0].photo, '/media/x.webp');
  assert.equal(mergeDoctors([{ ...row, photo: '/media/x.webp' }], { 'doctor-narimbetov': '/media/new.webp' })[0].photo, '/media/new.webp');
  // Lavozim o'zgarmagan — repodagi tarjima ishlatiladi.
  assert.equal(mergeDoctors([row])[0].job_ru, repo.job_ru);
});

await test('faolsiz va buzuq yozuvlar chiqmaydi, tartib repodagidek', () => {
  const rows = [
    NEW_DOCTOR,
    { doctor_id: 'murtazayeva', name: 'Murtazayeva Raʼno', job: 'Ginekolog', dept_id: 'ginekologiya', active: false },
    { doctor_id: 'rahimov', name: 'Rahimov Umidjon', job: 'Oliy toifali pediatr', dept_id: 'pediatriya' },
    { doctor_id: 'narimbetov', name: 'Narimbetov Alisher', job: 'Pediatr', dept_id: 'pediatriya' },
    { doctor_id: '', name: 'Ismsiz' },
    { doctor_id: 'x', name: '   ' },
  ];
  assert.deepEqual(
    mergeDoctors(rows).map((d) => d.id),
    ['narimbetov', 'rahimov', 'boboyarova'],
  );
});

const { startFakeDynamo, stopFakeDynamo, seed } = await import('./fake-dynamo.mjs');
process.env.DIMED_DYNAMO_ENDPOINT = await startFakeDynamo();
seed('test_doctors', 'boboyarova', NEW_DOCTOR);
seed('test_doctors', 'ashurov', { doctor_id: 'ashurov', name: 'Ashurov Tursunali', job: 'Terapevt · Kardiolog', dept_id: 'terapiya', shifts: [{ start: '08:00', end: '17:00' }], workdays: [1, 2, 3, 4, 5, 6], price: 70000 });
seed('test_site_media', 'doctor-boboyarova', { slot: 'doctor-boboyarova', key: 'k', url: '/media/doctor-boboyarova-1.webp', updated_at: '2026-12-11T00:00:00Z' });

await test('loadSiteDoctors — bazadan, admin yuklagan rasm bilan', async () => {
  const { doctors, source } = await loadSiteDoctors();
  assert.equal(source, 'db');
  assert.deepEqual(doctors.map((d) => d.id), ['ashurov', 'boboyarova']);
  assert.equal(doctors[1].photo, '/media/doctor-boboyarova-1.webp');
});

if (process.argv.includes('--build')) {
  await test('astro build — yangi shifokor tayyor HTML’da', async () => {
    // spawnSync emas: soxta baza shu jarayonda ishlaydi, u band bo'lmasin.
    const run = await new Promise((resolve) => {
      const child = spawn('npx', ['astro', 'build'], { cwd: root, env: process.env });
      let out = '';
      child.stdout.on('data', (c) => (out += c));
      child.stderr.on('data', (c) => (out += c));
      child.on('close', (status) => resolve({ status, out }));
    });
    assert.equal(run.status, 0, run.out);
    assert.match(run.out, /Bazadan 2 ta faol shifokor/);
    for (const page of ['index.html', 'ru/index.html', 'en/index.html']) {
      const html = readFileSync(join(root, 'dist', page), 'utf8');
      assert.match(html, /data-doc-card="boboyarova"/, page);
      assert.match(html, /<h3[^>]*>Boboyarova Firuza<\/h3>/, page);
      assert.match(html, /"@type":"Physician","name":"Boboyarova Firuza"/, page);
      assert.match(html, /id="statDoctors"[^>]*>2</, page);
      assert.doesNotMatch(html, /data-doc-card="narimbetov"/, page);
    }
  });
}

stopFakeDynamo();
console.log(`\n${passed} ta test o‘tdi.`);
