/**
 * Bron voronkasi — kunlik sanoq (`dimed_funnel`).
 *
 * Bitta yozuv = bitta kun: { funnel: "booking", day: "YYYY-MM-DD",
 * step_1_bolim: 120, step_2_shifokor: 64, … }. Sayt har sahifa
 * ko'rishda yetib borilgan qadamlarni bitta so'rovda yuboradi — server
 * o'sha kunning sanoqlarini **bitta UpdateItem** bilan oshiradi (1 WCU).
 * Jadval bepul tarifda (PROVISIONED 1/1): navbatchilikdan oshsa DynamoDB
 * so'rovni rad etadi (pul olmaydi), sanoq bir oz kam chiqadi xolos.
 *
 * Shaxsiy ma'lumot yo'q: telefon, ism, IP, brauzer belgisi, cookie —
 * hech biri yozilmaydi. Yozuvlar 400 kundan keyin TTL bilan o'chadi.
 */
import { QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { db, TABLES } from './db.ts';
import { toTashkent } from './time.ts';
import { FUNNEL_IDS } from '../../../src/lib/funnel-steps.ts';

export { FUNNEL_STEPS, FUNNEL_EXTRA, FUNNEL_IDS, cleanFunnelSteps } from '../../../src/lib/funnel-steps.ts';

/** Bitta voronka — bron vidjeti (keyin boshqasi qo'shilsa, kalit boshqa bo'ladi). */
export const FUNNEL_KEY = 'booking';
const KEEP_DAYS = 400;

export type FunnelDay = { day: string; counts: Record<string, number> };

/** Qadamlar sanog'ini bugungi (Toshkent) kunda bittaga oshiradi. */
export async function recordFunnel(steps: readonly string[], now = new Date()): Promise<void> {
  if (!steps.length) return;
  const names: Record<string, string> = {};
  const sets = steps.map((id, i) => {
    names[`#s${i}`] = id;
    return `#s${i} = if_not_exists(#s${i}, :z) + :one`;
  });
  await db.send(
    new UpdateCommand({
      TableName: TABLES.funnel,
      Key: { funnel: FUNNEL_KEY, day: toTashkent(now).dateKey },
      UpdateExpression: `SET ${sets.join(', ')}, expires_at = :exp`,
      ExpressionAttributeNames: names,
      ExpressionAttributeValues: {
        ':z': 0,
        ':one': 1,
        ':exp': Math.floor(now.getTime() / 1000) + KEEP_DAYS * 24 * 60 * 60,
      },
    }),
  );
}

/** [from, to] oralig'idagi kunlar (yozuvi yo'q kun — ro'yxatda yo'q). */
export async function readFunnel(from: string, to: string): Promise<FunnelDay[]> {
  const out: FunnelDay[] = [];
  let startKey: Record<string, unknown> | undefined;
  do {
    const page = await db.send(
      new QueryCommand({
        TableName: TABLES.funnel,
        KeyConditionExpression: 'funnel = :f AND #d BETWEEN :a AND :b',
        ExpressionAttributeNames: { '#d': 'day' },
        ExpressionAttributeValues: { ':f': FUNNEL_KEY, ':a': from, ':b': to },
        ExclusiveStartKey: startKey,
      }),
    );
    for (const item of page.Items ?? []) {
      const counts: Record<string, number> = {};
      for (const id of FUNNEL_IDS) {
        const n = Number(item[id] ?? 0);
        counts[id] = Number.isFinite(n) && n > 0 ? n : 0;
      }
      out.push({ day: String(item.day), counts });
    }
    startKey = page.LastEvaluatedKey;
  } while (startKey);
  return out.sort((a, b) => a.day.localeCompare(b.day));
}
