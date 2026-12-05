import type { Context } from '@netlify/functions';
import { readFunnel, FUNNEL_STEPS, FUNNEL_EXTRA } from './lib/funnel.ts';
import { requireAdmin } from './lib/admin-auth.ts';
import { toTashkent, addDays, isDateKey, daysBetween } from './lib/time.ts';
import { logToAdmin } from './lib/telegram.ts';
import { json, error } from './lib/http.ts';

/**
 * Admin — bron voronkasi (/kabinet/admin/voronka).
 *
 *   GET /api/admin-funnel?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Har qadam bo'yicha jami son va kunlar kesimi. Foizlarni sahifa hisoblaydi.
 * Standart oraliq — oxirgi 30 kun (Toshkent vaqti), eng ko'pi 366 kun.
 */
const MAX_DAYS = 366;

export default async (request: Request, _context: Context): Promise<Response> => {
  const denied = requireAdmin(request);
  if (denied) return denied;
  if (request.method !== 'GET') return error('Faqat GET', 405);

  const url = new URL(request.url);
  const today = toTashkent(new Date()).dateKey;
  const to = url.searchParams.get('to') ?? today;
  const from = url.searchParams.get('from') ?? addDays(to, -29);
  if (!isDateKey(from) || !isDateKey(to) || from > to) return error('Sana oralig‘i noto‘g‘ri');
  if (daysBetween(from, to) >= MAX_DAYS) return error(`Eng ko‘pi ${MAX_DAYS} kun`);

  try {
    const days = await readFunnel(from, to);
    const totals: Record<string, number> = {};
    for (const s of [...FUNNEL_STEPS, ...FUNNEL_EXTRA]) {
      totals[s.id] = days.reduce((sum, d) => sum + (d.counts[s.id] ?? 0), 0);
    }
    return json(
      { from, to, steps: FUNNEL_STEPS, extra: FUNNEL_EXTRA, totals, days },
      200,
      { 'cache-control': 'private, no-store' },
    );
  } catch (err) {
    await logToAdmin('admin-funnel', err);
    // Jadval hali yaratilmagan bo'lishi mumkin — admin sababini ko'rsin.
    const missing = (err as { name?: string })?.name === 'ResourceNotFoundException';
    return error(
      missing
        ? 'Voronka jadvali (dimed_funnel) hali yaratilmagan — README dagi buyruq bilan yarating.'
        : 'Voronkani o‘qishda xatolik',
      missing ? 503 : 500,
    );
  }
};
