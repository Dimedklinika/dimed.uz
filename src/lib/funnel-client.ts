/**
 * Bron voronkasi — brauzer tomoni (src/lib/funnel-steps.ts, /api/funnel).
 *
 * Vidjet `track('step_3_vaqt')` deydi; hodisalar yig'ilib, sahifa yashirilganda
 * (boshqa ilovaga o'tish, yopish) yoki navbat olinganda **bitta** so'rov bilan
 * yuboriladi — har qadamga alohida so'rov emas (Netlify bepul limiti tejaladi).
 *
 * Bir oqimda bitta qadam bir marta sanaladi: yuborilganlar sessionStorage'da
 * 30 daqiqa turadi (sahifa qayta yuklansa ham takrorlanmaydi). Navbat
 * olingach `restart()` — keyingi bron (masalan, bolaga) yangi oqim.
 *
 * Shaxsiy ma'lumot yo'q: faqat qadam nomlari. Cookie ham, identifikator ham
 * yaratilmaydi. Xotira yopiq bo'lsa ham ishlaydi (try/catch).
 */
import { FUNNEL_IDS } from './funnel-steps';

const SENT_KEY = 'dimed_funnel_sent';
const SENT_TTL_MS = 30 * 60 * 1000;
const ENDPOINT = '/api/funnel';

type Saved = { t: number; ids: string[] };

function readSent(): Set<string> {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SENT_KEY) ?? 'null') as Saved | null;
    if (raw && typeof raw.t === 'number' && Date.now() - raw.t < SENT_TTL_MS && Array.isArray(raw.ids)) {
      return new Set(raw.ids.filter((x) => FUNNEL_IDS.includes(x)));
    }
  } catch {
    /* yopiq yoki buzuq */
  }
  return new Set();
}

function writeSent(ids: Set<string>): void {
  try {
    sessionStorage.setItem(SENT_KEY, JSON.stringify({ t: Date.now(), ids: [...ids] } satisfies Saved));
  } catch {
    /* yopiq — takror sanoq ehtimoli bor, xolos */
  }
}

export type Funnel = {
  /** Qadamga yetildi (takrori e'tiborsiz). */
  track: (id: string) => void;
  /** Shu qadamlar boshqa joyda allaqachon sanalgan (masalan, kirishdan oldingi brauzerda). */
  skip: (ids: readonly string[]) => void;
  /** Yig'ilganini hozir yuborish. */
  flush: () => void;
  /** Yangi oqim (navbat olingach). */
  restart: () => void;
};

export function createFunnel(): Funnel {
  let sent = readSent();
  const pending = new Set<string>();

  const flush = () => {
    if (!pending.size) return;
    const body = JSON.stringify({ steps: [...pending] });
    pending.forEach((id) => sent.add(id));
    pending.clear();
    writeSent(sent);
    try {
      // sendBeacon sahifa yopilayotganda ham yetib boradi; matn — CORS so'rovisiz.
      if (navigator.sendBeacon?.(ENDPOINT, body)) return;
    } catch {
      /* quyida fetch */
    }
    void fetch(ENDPOINT, { method: 'POST', body, keepalive: true, credentials: 'omit' }).catch(() => {});
  };

  const onHide = () => {
    if (document.visibilityState === 'hidden') flush();
  };
  document.addEventListener('visibilitychange', onHide);
  window.addEventListener('pagehide', flush);

  return {
    track(id) {
      if (!FUNNEL_IDS.includes(id) || sent.has(id)) return;
      pending.add(id);
    },
    skip(ids) {
      ids.forEach((id) => {
        pending.delete(id);
        sent.add(id);
      });
      writeSent(sent);
    },
    flush,
    restart() {
      flush();
      sent = new Set();
      writeSent(sent);
    },
  };
}
