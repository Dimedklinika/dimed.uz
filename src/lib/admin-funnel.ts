/**
 * /kabinet/admin/voronka — bron voronkasi (qaysi qadamgacha yetib,
 * qayerda tushib qolishgan). Ma'lumot: /api/admin-funnel.
 *
 * Har qadam uchun: son, boshlanishga nisbatan % va oldingi qadamga
 * nisbatan %, keyingi qadamga o'tmay qolganlar. Pastda kunlar kesimi
 * (jadval — grafikning matnli ko'rinishi ham).
 */
import { t } from '../data/i18n';
import { getLang } from './lang';
import { showSignIn } from './signin';
import { tashkentToday, addDaysKey } from './visiting';

type Step = { id: string; label: string };
type Day = { day: string; counts: Record<string, number> };
type Data = { from: string; to: string; steps: Step[]; extra: Step[]; totals: Record<string, number>; days: Day[] };

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);
const fmtN = (n: number) => n.toLocaleString('ru-RU').replace(/ /g, ' ');
/** Foiz: 0 ga bo'linmaydi; 10 dan kichigi bir xona kasr bilan. */
export const pct = (part: number, whole: number): string => {
  if (!whole) return '—';
  const p = (part / whole) * 100;
  return `${p < 10 && p > 0 ? p.toFixed(1) : Math.round(p)}%`;
};

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const fmtDay = (d: string) => {
  const [, m = 1, day = 1] = d.split('-').map(Number);
  return `${day}-${MONTHS[m - 1]}`;
};

export function initFunnelAdmin(): void {
  let first = true;

  function setRange(range: string): void {
    const today = tashkentToday();
    const back = range === 'today' ? 0 : range === '7' ? 6 : range === '90' ? 89 : 29;
    el<HTMLInputElement>('fromDay').value = addDaysKey(today, -back);
    el<HTMLInputElement>('toDay').value = today;
    document
      .querySelectorAll<HTMLButtonElement>('[data-range]')
      .forEach((b) => b.classList.toggle('on', b.dataset.range === range));
    void load();
  }

  async function load(): Promise<void> {
    const from = el<HTMLInputElement>('fromDay').value;
    let to = el<HTMLInputElement>('toDay').value || from;
    if (to < from) {
      to = from;
      el<HTMLInputElement>('toDay').value = to;
    }
    let data: Data;
    try {
      const res = await fetch(`/api/admin-funnel?${new URLSearchParams({ from, to })}`, { credentials: 'same-origin' });
      const body = (await res.json().catch(() => ({}))) as Data & { error?: string; telegramId?: string };
      if (res.status === 401 || res.status === 403) {
        showSignIn(
          res.status,
          [
            t('denied.admin', getLang()),
            body.telegramId ? `Sizning Telegram ID: ${body.telegramId} — buni Netlify’da ADMIN_TELEGRAM_IDS ga qo‘ying.` : '',
          ]
            .filter(Boolean)
            .join(' '),
          'denied',
        );
        el('content').hidden = true;
        return;
      }
      if (!res.ok) throw new Error(body.error ?? `Xatolik (${res.status})`);
      data = body;
    } catch (err) {
      const text = err instanceof Error ? err.message : 'Xatolik';
      if (first) el('loading').textContent = `Ma’lumotlarni yuklab bo‘lmadi: ${text}`;
      else alert(text);
      return;
    }
    if (first) {
      first = false;
      el('loading').hidden = true;
      el('content').hidden = false;
    }
    render(data);
  }

  function render(data: Data): void {
    const { steps, extra, totals, days } = data;
    const start = totals[steps[0]?.id ?? ''] ?? 0;
    const done = totals[steps[steps.length - 1]?.id ?? ''] ?? 0;
    const max = Math.max(1, ...steps.map((s) => totals[s.id] ?? 0));

    el('stats').innerHTML = [
      `<div class="chip"><b>${fmtN(start)}</b><small>vidjetni koʻrgan</small></div>`,
      `<div class="chip ok"><b>${fmtN(done)}</b><small>navbat olgan</small></div>`,
      `<div class="chip"><b>${pct(done, start)}</b><small>konversiya</small></div>`,
    ].join('');

    el('empty').hidden = start > 0 || days.length > 0;
    el('funnel').innerHTML = steps
      .map((s, i) => {
        const n = totals[s.id] ?? 0;
        const prev = i > 0 ? (totals[steps[i - 1]!.id] ?? 0) : n;
        const next = steps[i + 1] ? (totals[steps[i + 1]!.id] ?? 0) : null;
        const lost = next === null ? 0 : Math.max(0, n - next);
        const width = Math.max(n ? 1.5 : 0, (n / max) * 100);
        return `<div class="fn-row" title="${esc(s.label)}: ${fmtN(n)} · boshidan ${pct(n, start)} · oldingi qadamdan ${i ? pct(n, prev) : '—'}">
          <div class="fn-lab">${esc(s.label)}</div>
          <div class="fn-track" aria-hidden="true"><i style="width:${width.toFixed(1)}%"></i></div>
          <div class="fn-num"><b>${fmtN(n)}</b><small>boshidan ${pct(n, start)}${i ? ` · oldingidan ${pct(n, prev)}` : ''}</small></div>
          ${
            next === null
              ? ''
              : `<div class="fn-drop">${lost ? `↓ ${fmtN(lost)} ta (${pct(lost, n)}) keyingi qadamga oʻtmagan` : '↓ hammasi keyingi qadamga oʻtgan'}</div>`
          }
        </div>`;
      })
      .join('');

    const shown = totals[extra[0]?.id ?? ''] ?? 0;
    const ok = totals[extra[1]?.id ?? ''] ?? 0;
    el('login').innerHTML = `<div class="chips">
        <div class="chip"><b>${fmtN(shown)}</b><small>${esc(extra[0]?.label ?? '')}</small></div>
        <div class="chip ok"><b>${fmtN(ok)}</b><small>${esc(extra[1]?.label ?? '')}</small></div>
        <div class="chip"><b>${pct(ok, shown)}</b><small>kirish soʻralganlardan kirgan</small></div>
      </div>`;

    const cols = [...steps, ...extra];
    el('days').innerHTML = days.length
      ? `<table class="fn-table">
          <thead><tr><th>Kun</th>${cols.map((c, i) => `<th title="${esc(c.label)}">${i < steps.length ? i + 1 : c.id === 'login_shown' ? 'Kirish soʻraldi' : 'Kirdi'}</th>`).join('')}</tr></thead>
          <tbody>${[...days]
            .reverse()
            .map(
              (d) =>
                `<tr><th>${esc(fmtDay(d.day))}</th>${cols.map((c) => `<td>${fmtN(d.counts[c.id] ?? 0)}</td>`).join('')}</tr>`,
            )
            .join('')}</tbody>
        </table>`
      : '<p class="empty">Bu oraliqda maʼlumot yoʻq.</p>';
  }

  document.querySelectorAll<HTMLButtonElement>('[data-range]').forEach((b) =>
    b.addEventListener('click', () => setRange(b.dataset.range ?? '30')),
  );
  el('reload').addEventListener('click', () => {
    document.querySelectorAll('[data-range]').forEach((b) => b.classList.remove('on'));
    void load();
  });
  setRange('30');
}
