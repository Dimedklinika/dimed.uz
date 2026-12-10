/**
 * Bron voronkasi (analitika) qadamlari — sayt, server va admin sahifasi
 * uchun bitta ro'yxat.
 *
 * Har qadam — "bemor shu joyga yetib keldi" degan bitta hodisa. Hech qanday
 * shaxsiy ma'lumot (telefon, ism, bemor, IP, cookie) yozilmaydi: server
 * faqat kunlik umumiy sonni oshiradi (netlify/functions/funnel.ts).
 *
 * Tartib muhim: admin sahifasida foiz shu tartib bo'yicha hisoblanadi.
 */
export type FunnelStep = { id: string; label: string };

export const FUNNEL_STEPS: readonly FunnelStep[] = [
  { id: 'step_1_bolim', label: '1. Vidjet koʻrildi — boʻlim tanlash' },
  { id: 'step_2_shifokor', label: '2. Boʻlim tanlandi — shifokor tanlash' },
  { id: 'step_3_vaqt', label: '3. Shifokor tanlandi — kun va vaqt' },
  { id: 'step_4_bemor', label: '4. Vaqt tanlandi — «Navbat kim uchun?»' },
  { id: 'step_5_tasdiq', label: '5. Bemor tanlandi — tasdiqlash' },
  { id: 'step_6_bron', label: 'Navbat olindi' },
];

/**
 * Qo'shimcha o'lchovlar (asosiy zanjirdan tashqari): 4-qadamda kirish
 * so'ralgan va Telegram orqali kirilgan — kirishda qancha bemor tushib
 * qolayotganini ko'rsatadi.
 */
export const FUNNEL_EXTRA: readonly FunnelStep[] = [
  { id: 'login_shown', label: 'Kirish soʻraldi (4-qadamda hali kirmagan edi)' },
  { id: 'login_ok', label: 'Telegram orqali kirdi' },
];

export const FUNNEL_IDS: readonly string[] = [...FUNNEL_STEPS, ...FUNNEL_EXTRA].map((s) => s.id);

/** Vidjet qadami raqami (1–5) → hodisa nomi. */
export const stepEventId = (n: number): string | null => FUNNEL_STEPS[n - 1]?.id ?? null;

/** Tashqaridan kelgan ro'yxat: faqat ma'lum nomlar, takrorsiz. */
export function cleanFunnelSteps(raw: unknown): string[] {
  if (!Array.isArray(raw) || raw.length > FUNNEL_IDS.length * 2) return [];
  const known = new Set(FUNNEL_IDS);
  return [...new Set(raw.filter((x): x is string => typeof x === 'string' && known.has(x)))];
}
