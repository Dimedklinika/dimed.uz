/**
 * Tahlil (buyurtma) sarlavhasini tanlangan tilda beradi.
 *
 * Server sarlavhani ikki ko'rinishda yuboradi: `title` — har doim
 * to'ldirilgan o'zbekcha matn, `titleKey` — sayt lug'atidagi kalit
 * (`panel.cbc`), agar nom ko'rsatkichlardan tanilgan bo'lsa.
 * Kalitsiz sarlavha (1C bergan nom yoki ko'rsatkich nomi) o'zbekcha —
 * katalogdagidek, ru/en da `analytes-i18n.ts` lug'atidan; u yerda ham
 * bo'lmasa asl nom qoladi.
 */
import { titleText } from '../data/analytes-i18n.ts';
import { messages, t, type Lang, type MessageKey } from '../data/i18n.ts';

export function resultTitle(
  group: { title: string; titleKey?: string },
  lang: Lang,
): string {
  const key = group.titleKey;
  return key && key in messages ? t(key as MessageKey, lang) : titleText(group.title, lang);
}
