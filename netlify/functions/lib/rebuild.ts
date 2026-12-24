import { optional } from './env.ts';
import { logToAdmin } from './telegram.ts';

/**
 * Saytni qayta yig'ish (Netlify build hook).
 *
 * Bosh sahifadagi shifokor kartalari build paytida bazadan HTML'ga
 * yoziladi (src/lib/site-doctors.ts) — qidiruv tizimlari va neyrotarmoqlar
 * ularni JS'siz ko'rishi uchun. Admin shifokorni qo'shsa, o'zgartirsa yoki
 * rasmini almashtirsa, HTML ham yangilanishi uchun sayt qayta yig'iladi.
 *
 * Ixtiyoriy: `DIMED_BUILD_HOOK_URL` sozlanmagan bo'lsa hech narsa
 * qilinmaydi — kartalar baribir brauzerda `/api/doctors` dan to'ldiriladi,
 * HTML esa navbatdagi deploy'da yangilanadi. Build hook Netlify'ning bepul
 * imkoniyati (Site configuration → Build & deploy → Build hooks).
 *
 * Xato admin amalini to'xtatmaydi: ma'lumot allaqachon saqlangan.
 */
export async function requestSiteRebuild(reason: string): Promise<void> {
  const hook = optional('DIMED_BUILD_HOOK_URL').trim();
  // Faqat Netlify'ning o'z build hook manzili — sozlamaga tasodifan
  // boshqa manzil yozilsa ham ma'lumot begona joyga ketmasin.
  if (!hook.startsWith('https://api.netlify.com/build_hooks/')) return;
  try {
    const url = `${hook}?trigger_title=${encodeURIComponent(`admin: ${reason}`)}`;
    const res = await fetch(url, { method: 'POST', signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error(`build hook HTTP ${res.status}`);
  } catch (err) {
    await logToAdmin('rebuild', err);
  }
}
