import type { ReviewDecisionKind, ReviewItem } from "@/api/client";

import { decisionsFor } from "./reviewUtils";

/** The review's list, grouped by what each item asks of the reviewer. */
export type GroupKey = "needs" | "asked" | "keep" | "decided" | "gone";

export const GROUPS: { key: GroupKey; title: string; folded: boolean; hint: string }[] = [
  { key: "needs", title: "Needs you", folded: false, hint: "The advice is to remove, change or ask, or it has none." },
  { key: "asked", title: "Asked, waiting", folded: false, hint: "A question is out; decide once it is answered." },
  { key: "keep", title: "Advice says keep", folded: true, hint: "Nothing flags these: accept the advice on all of them at once." },
  { key: "decided", title: "Decided", folded: true, hint: "Kept, to remove or to change. Click one to change your mind." },
  { key: "gone", title: "Removed in Azure", folded: true, hint: "No longer there: nothing to decide." },
];

export function groupOf(i: ReviewItem): GroupKey {
  if (i.gone_at !== null && i.decision !== "remove") return "gone";
  if (i.decision === "ask") return "asked";
  if (i.decision !== null) return "decided";
  return i.suggested === "keep" ? "keep" : "needs";
}

export function grouped(items: ReviewItem[]): Record<GroupKey, ReviewItem[]> {
  const out: Record<GroupKey, ReviewItem[]> = { needs: [], asked: [], keep: [], decided: [], gone: [] };
  for (const i of items) out[groupOf(i)].push(i);
  return out;
}

/**
 * The item to show after deciding ``id``: the next one that needs you after it
 * in the list, else the first one left, else ``null`` (nothing left to decide).
 */
export function nextToDecide(items: ReviewItem[], id: number): number | null {
  const needs = (i: ReviewItem) => i.id !== id && groupOf(i) === "needs";
  const at = items.findIndex((i) => i.id === id);
  const after = items.slice(at + 1).find(needs);
  return (after ?? items.find(needs))?.id ?? null;
}

/** The item ``step`` places away in the order shown (wrapping stops at the ends). */
export function moveFrom(order: number[], id: number | null, step: 1 | -1): number | null {
  if (order.length === 0) return null;
  const at = id === null ? -1 : order.indexOf(id);
  if (at === -1) return order[0];
  return order[Math.min(order.length - 1, Math.max(0, at + step))];
}

/** Keys 1 to 4: keep, remove, change, ask, among the decisions the item can take. */
export function decisionForKey(key: string, item: ReviewItem): ReviewDecisionKind | null {
  const all: ReviewDecisionKind[] = ["keep", "remove", "change", "ask"];
  const d = all[Number(key) - 1];
  return d && decisionsFor(item.kind).includes(d) ? d : null;
}
