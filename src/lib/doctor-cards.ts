/**
 * «Shifokorlarimiz» kartalarini jonli ro'yxatga tenglashtirish.
 *
 * Kartalar build paytida bazadan HTML'ga yoziladi (lib/site-doctors.ts).
 * Lekin admin panelda shifokor qo'shilgandan keyin sayt qayta yig'ilguncha
 * HTML'da u yo'q — shu oraliqda bemor kartani ko'rishi uchun `/api/doctors`
 * kelgach yetishmayotgan kartalar `#docCardTpl` qolipidan yaratiladi
 * (GitHub issue #14). Ortiqchalari (ishdan bo'shagan) yashiriladi.
 */
import { experienceText, hoursText } from '../data/doctors.ts';
import type { Lang } from '../data/i18n.ts';
import { PLACEHOLDER_PHOTO } from './site-doctors-shared.ts';

/** `/api/doctors` javobidan bizga keragi. */
export type LiveDoctor = {
  id: string;
  name: string;
  job: string;
  deptId: string;
  experience?: string;
  photo?: string;
  hours?: string;
  slotMinutes?: number;
};

/** Yangi yaratilgan kartalar soni (testlar va log uchun). */
export function syncDoctorCards(live: LiveDoctor[], lang: Lang, root: Document = document): number {
  const box = root.querySelector<HTMLElement>('.doc-cards');
  const tpl = root.getElementById('docCardTpl') as HTMLTemplateElement | null;
  if (!box) return 0;

  const liveIds = new Set(live.map((d) => d.id));
  box.querySelectorAll<HTMLElement>('[data-doc-card]').forEach((card) => {
    card.hidden = !liveIds.has(card.dataset.docCard ?? '');
  });
  if (!tpl) return 0;

  const have = new Set([...box.querySelectorAll<HTMLElement>('[data-doc-card]')].map((c) => c.dataset.docCard));
  let added = 0;
  for (const d of live) {
    if (!d?.id || !d.name || have.has(d.id)) continue;
    const card = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
    card.dataset.docCard = d.id;

    const img = card.querySelector('img');
    if (img) {
      img.src = d.photo || PLACEHOLDER_PHOTO;
      img.alt = d.name;
      img.dataset.mediaSlot = `doctor-${d.id}`;
    }
    const set = (field: string, text: string) => {
      const el = card.querySelector<HTMLElement>(`[data-f="${field}"]`);
      if (!el) return null;
      el.textContent = text;
      return el;
    };
    set('name', d.name);
    set('job', d.job);

    const exp = card.querySelector<HTMLElement>('[data-f="exp"]');
    if (exp) {
      if (d.experience) exp.textContent = `${experienceText(d.experience, lang)} ${exp.dataset.label ?? ''}`.trim();
      else exp.remove();
    }
    const hours = card.querySelector<HTMLElement>('[data-f="hours"]');
    if (hours) {
      if (d.hours) hours.textContent = hoursText(d.hours, lang);
      else hours.remove();
    }
    const slot = card.querySelector<HTMLElement>('[data-f="slot"]');
    if (slot) slot.textContent = `${d.slotMinutes || 60} ${slot.dataset.label ?? ''}`.trim();

    const btn = card.querySelector<HTMLElement>('[data-book-doc]');
    if (btn) {
      btn.dataset.bookDept = d.deptId;
      btn.dataset.bookDoc = d.id;
    }
    box.appendChild(card);
    added++;
  }
  return added;
}
