/**
 * Bron vidjetidagi tanlov (shifokor, kun, vaqt, xizmat) — kirish paytida
 * yo'qolmasligi uchun.
 *
 * Muammo: bemor shifokor va vaqtni tanlab, 4-qadamda Telegram orqali
 * kiradi. Botdagi "Saytga kirish" tugmasi saytni ko'pincha **Telegram
 * ichidagi brauzerda** ochadi — bu boshqa brauzer konteksti, u yerda
 * oldingi sahifaning xotirasi ham, localStorage'i ham yo'q. Natijada
 * bemor kabinetga tushar va tanlovni boshidan qilardi. Ba'zan Telegram'ga
 * o'tib qaytganda brauzer sahifani qayta yuklaydi — u ham tanlovni o'chirardi.
 *
 * Yechim — tanlov ikki yo'l bilan olib boriladi:
 *   1. Manzil: `/?bron=<shifokor>&kun=<YYYY-MM-DD>&vaqt=<HH:MM>&xizmat=<id>`.
 *      Kirish sessiyasiga `next` sifatida yoziladi, bot uni "Saytga kirish"
 *      havolasiga qo'shadi — istalgan brauzerda ishlaydi.
 *   2. sessionStorage + localStorage (zaxira): sahifa qayta yuklansa yoki
 *      havola shu brauzerning boshqa oynasida ochilsa. Xotira yopiq bo'lishi
 *      mumkin (Safari maxfiy rejimi, ba'zi in-app brauzerlar) — hammasi
 *      try/catch ichida, xato bo'lsa jimgina o'tib ketiladi.
 *
 * Shaxsiy ma'lumot (ism, telefon, bemor) bu yerga yozilmaydi.
 */

export type BookingDraft = {
  docId: string;
  /** YYYY-MM-DD yoki null (kun hali tanlanmagan). */
  date: string | null;
  /** HH:MM yoki null. */
  time: string | null;
  serviceId: string;
};

export const DRAFT_KEY = 'dimed_booking_draft';
/** Kirish uchun yetarli vaqt; eskisi tiklanmaydi. */
export const DRAFT_TTL_MS = 30 * 60 * 1000;

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Tashqaridan kelgan qiymatlarni tekshiradi; shifokori yo'q yoki buzuq — null. */
export function cleanDraft(raw: unknown): BookingDraft | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const docId = typeof r.docId === 'string' && ID_RE.test(r.docId) ? r.docId : null;
  if (!docId) return null;
  const date = typeof r.date === 'string' && DATE_RE.test(r.date) ? r.date : null;
  // Kunsiz vaqt ma'nosiz.
  const time = date && typeof r.time === 'string' && TIME_RE.test(r.time) ? r.time : null;
  const serviceId =
    typeof r.serviceId === 'string' && ID_RE.test(r.serviceId) ? r.serviceId : 'main';
  return { docId, date, time, serviceId };
}

/** Manzil qismi: `bron=…&kun=…&vaqt=…[&xizmat=…]`. */
export function draftToQuery(draft: BookingDraft): string {
  const q = new URLSearchParams({ bron: draft.docId });
  if (draft.date) q.set('kun', draft.date);
  if (draft.date && draft.time) q.set('vaqt', draft.time);
  if (draft.serviceId && draft.serviceId !== 'main') q.set('xizmat', draft.serviceId);
  return q.toString();
}

/** `location.search` dan; `bron` bo'lmasa yoki buzuq bo'lsa — null. */
export function draftFromQuery(search: string): BookingDraft | null {
  const q = new URLSearchParams(search);
  if (!q.has('bron')) return null;
  return cleanDraft({
    docId: q.get('bron'),
    date: q.get('kun'),
    time: q.get('vaqt'),
    serviceId: q.get('xizmat') ?? 'main',
  });
}

/** Manzildan bron parametrlarini olib tashlaydi (qolganini saqlab). */
export function stripDraftQuery(search: string): string {
  const q = new URLSearchParams(search);
  ['bron', 'kun', 'vaqt', 'xizmat'].forEach((k) => q.delete(k));
  const rest = q.toString();
  return rest ? `?${rest}` : '';
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const stores = (): Store[] => {
  const out: Store[] = [];
  // Xotiraga murojaatning o'zi ham xato tashlashi mumkin (SecurityError).
  try {
    out.push(window.sessionStorage);
  } catch {
    /* yopiq */
  }
  try {
    out.push(window.localStorage);
  } catch {
    /* yopiq */
  }
  return out;
};

/** Ikkala xotiraga yozadi (vaqt belgisi bilan); faqat ruxsat etilgan maydonlar. */
export function saveDraft(draft: BookingDraft, now = Date.now(), list: Store[] = stores()): void {
  const clean = cleanDraft(draft);
  if (!clean) return;
  const value = JSON.stringify({ ...clean, t: now });
  for (const s of list) {
    try {
      s.setItem(DRAFT_KEY, value);
    } catch {
      /* to'la yoki yopiq — manzil orqali baribir ishlaydi */
    }
  }
}

/** Avval sessionStorage, keyin localStorage; eskirgan yoki buzuq — null. */
export function readDraft(now = Date.now(), list: Store[] = stores()): BookingDraft | null {
  for (const s of list) {
    try {
      const raw = JSON.parse(s.getItem(DRAFT_KEY) ?? 'null') as { t?: unknown } | null;
      if (!raw || typeof raw.t !== 'number' || now - raw.t > DRAFT_TTL_MS || raw.t > now + 60_000) {
        continue;
      }
      const draft = cleanDraft(raw);
      if (draft) return draft;
    } catch {
      /* buzuq yozuv — keyingisi */
    }
  }
  return null;
}

export function clearDraft(list: Store[] = stores()): void {
  for (const s of list) {
    try {
      s.removeItem(DRAFT_KEY);
    } catch {
      /* yopiq */
    }
  }
}
