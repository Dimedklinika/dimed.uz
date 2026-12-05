import type { Context } from '@netlify/functions';
import { recordFunnel, cleanFunnelSteps } from './lib/funnel.ts';
import { sameOrigin } from './lib/admin-auth.ts';
import { logToAdmin } from './lib/telegram.ts';
import { error } from './lib/http.ts';

/**
 * Bron voronkasi hodisalari (analitika, 10-vazifa).
 *
 *   POST /api/funnel  {"steps": ["step_1_bolim", "step_2_shifokor", …]}
 *
 * Vidjet sahifadan chiqishda (yoki navbat olinganda) bitta so'rov yuboradi
 * (`navigator.sendBeacon`, matn ko'rinishida). Faqat ma'lum qadam nomlari
 * qabul qilinadi; telefon, ism, IP, cookie — hech narsa saqlanmaydi.
 *
 * Analitika asosiy ishga xalaqit bermasin: baza javob bermasa ham 204
 * qaytariladi (sanoq yo'qoladi, xolos). Bot va avtomatik brauzerlar
 * sanalmaydi.
 */
const MAX_BODY = 1024;
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|telegrambot/i;

const noContent = () => new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });

export default async (request: Request, _context: Context): Promise<Response> => {
  if (request.method !== 'POST') return error('Faqat POST', 405);
  // Begona saytdan kelgan "hodisa" sanoqni buzmasin.
  if (!sameOrigin(request)) return error('Ruxsat etilmagan so‘rov', 403);
  if (BOT_UA.test(request.headers.get('user-agent') ?? '')) return noContent();

  const text = await request.text().catch(() => '');
  if (text.length > MAX_BODY) return error('Juda katta so‘rov', 413);
  let steps: string[] = [];
  try {
    steps = cleanFunnelSteps((JSON.parse(text) as { steps?: unknown } | null)?.steps);
  } catch {
    return error('Noto‘g‘ri so‘rov');
  }
  if (!steps.length) return noContent();

  try {
    await recordFunnel(steps);
  } catch (err) {
    // Jadval yo'q yoki bepul sig'imdan oshdi — sahifaga ta'sir qilmasin.
    await logToAdmin('funnel', err);
  }
  return noContent();
};
