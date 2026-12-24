/**
 * Saytdagi shifokorlar ro'yxati — sahifa yig'ilayotganda (build) bazadan.
 *
 * Nima uchun: bosh sahifadagi «Shifokorlarimiz» kartalari, bo'limlardagi
 * shifokor soni va Google uchun schema.org razmetkasi ilgari faqat
 * repodagi `src/data/doctors.ts` dan chizilardi. Admin panelda qo'shilgan
 * shifokor (masalan, yangi ginekolog) bazada bor, bron vidjetida ham
 * chiqadi, lekin sahifaning HTML'ida yo'q edi — qidiruv tizimlari va
 * neyrotarmoqlar (ChatGPT, Gemini …) uni ko'rmasdi, kartasi ham yo'q edi.
 *
 * Endi build paytida `doctors` jadvali (va admin yuklagan rasmlar,
 * `site_media`) o'qiladi va kartalar shu ro'yxatdan HTML'ga yoziladi.
 * Baza yetib bo'lmasa (kalit yo'q, IAM ruxsati yo'q, tarmoq) — build
 * yiqilmaydi, repodagi statik ro'yxat ishlatiladi va logga sabab yoziladi.
 *
 * Kalitlar funksiyalardagi bilan bir xil: `DIMED_AWS_ACCESS_KEY_ID`,
 * `DIMED_AWS_SECRET_ACCESS_KEY` (Netlify'da ularning "Scopes" ro'yxatida
 * Builds ham belgilangan bo'lishi kerak). `DIMED_BUILD_STATIC_DOCTORS=1`
 * — bazaga umuman murojaat qilmaslik (lokal ishlash uchun).
 */
import { doctors as repoDoctors, type Doctor } from '../data/doctors.ts';
import { toAgeGroup } from './age.ts';
import { PLACEHOLDER_PHOTO } from './site-doctors-shared.ts';

export { PLACEHOLDER_PHOTO };

/** Bazadagi `doctors` jadvalining yozuvi (faqat bizga keragi). */
export type DoctorRow = {
  doctor_id?: unknown;
  name?: unknown;
  job?: unknown;
  dept_id?: unknown;
  experience?: unknown;
  photo?: unknown;
  hours?: unknown;
  shifts?: unknown;
  slot_minutes?: unknown;
  workdays?: unknown;
  price?: unknown;
  active?: unknown;
  age_group?: unknown;
};

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown, fallback: number): number => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

const DAY_ABBR = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh'];

/**
 * `hours` maydoni bo'sh bo'lsa, ish kunlari va smenalardan
 * "Du–Sh · 08:30–16:00" shaklini hosil qiladi (statik ro'yxatdagi kabi).
 * Kunlar ketma-ket bo'lmasa — vergul bilan: "Du, Ch, Ju · 09:00–13:00".
 */
export function hoursFrom(workdays: number[], shifts: { start: string; end: string }[]): string {
  if (!shifts.length) return '';
  const time = `${shifts[0].start}–${shifts[shifts.length - 1].end}`;
  // Dushanbadan boshlab tartiblaymiz: 1..6, 0 (yakshanba) oxirida.
  const order = [...new Set(workdays)].filter((d) => d >= 0 && d <= 6).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (!order.length) return time;
  const pos = order.map((d) => (d + 6) % 7);
  const consecutive = pos.every((p, i) => i === 0 || p === pos[i - 1] + 1);
  const days =
    order.length === 1
      ? DAY_ABBR[order[0]]
      : consecutive
        ? `${DAY_ABBR[order[0]]}–${DAY_ABBR[order[order.length - 1]]}`
        : order.map((d) => DAY_ABBR[d]).join(', ');
  return `${days} · ${time}`;
}

const isShift = (v: unknown): v is { start: string; end: string } =>
  !!v && typeof v === 'object' && typeof (v as { start?: unknown }).start === 'string' && typeof (v as { end?: unknown }).end === 'string';

/**
 * Bazadagi yozuvlarni saytdagi `Doctor` shakliga o'giradi.
 *
 * - Faqat faol (`active !== false`) shifokorlar qaytadi.
 * - Rasm: admin yuklagan (`site_media`, `doctor-<id>`) → bazadagi `photo`
 *   → repodagi rasm → neytral siluet.
 * - Ism tarjima qilinmaydi; lavozimning ru/en tarjimasi bazada yo'q,
 *   shuning uchun repoda shu shifokor bo'lsa o'shandan, bo'lmasa o'zbekchasi.
 * - Tartib: repodagi shifokorlar avvalgi tartibida, yangilari ism bo'yicha
 *   oxirida — sahifa "sakramaydi".
 * - Ismi yoki identifikatori yo'q buzuq yozuv tashlab ketiladi.
 */
export function mergeDoctors(
  rows: DoctorRow[],
  media: Record<string, string> = {},
  fallback: Doctor[] = repoDoctors,
): Doctor[] {
  const byId = new Map(fallback.map((d) => [d.id, d]));
  const order = new Map(fallback.map((d, i) => [d.id, i]));

  const list: Doctor[] = [];
  for (const row of rows) {
    const id = str(row.doctor_id);
    const name = str(row.name);
    if (!id || !name || row.active === false) continue;
    const repo = byId.get(id);
    const job = str(row.job) || repo?.job || '';
    const shifts = Array.isArray(row.shifts) ? row.shifts.filter(isShift) : repo?.shifts ?? [];
    const workdays = Array.isArray(row.workdays)
      ? row.workdays.map(Number).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      : repo?.workdays ?? [];
    list.push({
      id,
      name,
      job,
      job_ru: repo && repo.job === job ? repo.job_ru : job,
      job_en: repo && repo.job === job ? repo.job_en : job,
      deptId: str(row.dept_id) || repo?.deptId || '',
      experience: str(row.experience),
      photo: media[`doctor-${id}`] || str(row.photo) || repo?.photo || PLACEHOLDER_PHOTO,
      hours: str(row.hours) || hoursFrom(workdays, shifts),
      shifts,
      slotMinutes: num(row.slot_minutes, 60),
      workdays,
      price: num(row.price, repo?.price ?? 0),
      active: true,
      ageGroup: toAgeGroup(row.age_group),
    });
  }

  return list.sort((a, b) => {
    const ia = order.get(a.id) ?? Infinity;
    const ib = order.get(b.id) ?? Infinity;
    return ia !== ib ? ia - ib : a.name.localeCompare(b.name);
  });
}

export type SiteDoctors = { doctors: Doctor[]; source: 'db' | 'repo' };

const repoActive = (): Doctor[] => repoDoctors.filter((d) => d.active !== false);

async function loadFromDb(): Promise<SiteDoctors> {
  if (process.env.DIMED_BUILD_STATIC_DOCTORS === '1') return { doctors: repoActive(), source: 'repo' };

  // Kalitsiz AWS SDK EC2 metadata'ni kutib build'ni sekinlashtiradi —
  // kalit (yoki testdagi soxta baza) bo'lmasa bazaga umuman chiqmaymiz.
  const { awsCredentials, optional } = await import('../../netlify/functions/lib/env.ts');
  if (!awsCredentials() && !optional('DIMED_DYNAMO_ENDPOINT')) {
    console.warn('[site-doctors] AWS kaliti yo‘q — shifokorlar repodagi ro‘yxatdan (src/data/doctors.ts).');
    return { doctors: repoActive(), source: 'repo' };
  }

  try {
    const { TABLES, scanAllPages } = await import('../../netlify/functions/lib/db.ts');
    const timeout = <T>(p: Promise<T>): Promise<T> =>
      Promise.race([p, new Promise<T>((_, reject) => setTimeout(() => reject(new Error('15 s ichida javob yo‘q')), 15_000))]);

    const rows = (await timeout(scanAllPages({ TableName: TABLES.doctors }, 500))) as DoctorRow[];

    // Rasmlar jadvali bo'lmasa ham (hali yaratilmagan) shifokorlar chiqaveradi.
    let media: Record<string, string> = {};
    try {
      const slots = (await timeout(scanAllPages({ TableName: TABLES.siteMedia }, 500))) as { slot?: string; url?: string }[];
      media = Object.fromEntries(
        slots.filter((s) => s.slot?.startsWith('doctor-') && s.url).map((s) => [s.slot as string, s.url as string]),
      );
    } catch (err) {
      console.warn(`[site-doctors] site_media o‘qilmadi (${(err as Error).message}) — bazadagi/repodagi rasmlar.`);
    }

    const doctors = mergeDoctors(rows, media);
    if (!doctors.length) {
      console.warn('[site-doctors] Bazada faol shifokor yo‘q — repodagi ro‘yxat ishlatildi.');
      return { doctors: repoActive(), source: 'repo' };
    }
    console.info(`[site-doctors] Bazadan ${doctors.length} ta faol shifokor: ${doctors.map((d) => d.name).join(', ')}`);
    return { doctors, source: 'db' };
  } catch (err) {
    console.warn(`[site-doctors] Baza o‘qilmadi (${(err as Error).message}) — repodagi ro‘yxat ishlatildi.`);
    return { doctors: repoActive(), source: 'repo' };
  }
}

let pending: Promise<SiteDoctors> | null = null;

/** Bitta build ichida bir marta o'qiladi: uchta til sahifasi bir javobdan foydalanadi. */
export function loadSiteDoctors(): Promise<SiteDoctors> {
  pending ??= loadFromDb();
  return pending;
}
