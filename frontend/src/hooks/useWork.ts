import { useCallback, useEffect, useState } from "react";

import { api } from "@/api/client";
import { useActivePolling } from "@/hooks/useActivePolling";
import { useMe } from "@/hooks/useMe";

const POLL_MS = 5 * 60_000;
const CHANGES_SEEN_KEY = "rbaclens.changes.seen";
/** With no visit on record, "new" changes are those of the last week. */
const DEFAULT_SINCE_MS = 7 * 24 * 3600 * 1000;

/** What waits for the person using the app: the side menu's counts and Home's "Your work". */
export type Work = {
  /** Review items still to decide (or asked) in rounds they can decide. */
  decide: number;
  /** The round with the most waiting, to open straight away. */
  decideRound: number | null;
  todos: number;
  overdue: number;
  /** Grants with an open high-severity reason, on what they can see. */
  look: number;
  /** Changes since they last opened the Changes page. */
  changes: number;
  changesSince: string;
};

/** A count that can't be had is 0, without failing the others. */
function safe<T>(call: () => Promise<T>): Promise<T | null> {
  return Promise.resolve()
    .then(call)
    .catch(() => null);
}

const EMPTY: Work = { decide: 0, decideRound: null, todos: 0, overdue: 0, look: 0, changes: 0, changesSince: "" };

/** When the person last opened the Changes page, in this browser. */
export function changesSeenAt(now: number = Date.now()): string {
  try {
    const at = Number(localStorage.getItem(CHANGES_SEEN_KEY));
    if (at > 0) return new Date(at).toISOString();
  } catch {
    // storage blocked: fall back to a week
  }
  return new Date(now - DEFAULT_SINCE_MS).toISOString();
}

export function markChangesSeen(now: number = Date.now()): void {
  try {
    localStorage.setItem(CHANGES_SEEN_KEY, String(now));
  } catch {
    // storage blocked
  }
}

/** Polls every 5 minutes while the page is visible. Each count falls back to 0 on its own. */
export function useWork(): Work {
  const me = useMe();
  const mine = !!me?.signed_in;
  const [work, setWork] = useState<Work>(EMPTY);
  const load = useCallback(() => {
    const since = changesSeenAt();
    Promise.all([
      safe(() => api.reviews.list({ mine })),
      safe(() => api.todos.summary()),
      safe(() => api.findings.list({ status: "open", severity: "high", per: "grant", limit: 1 })),
      safe(() => api.changes.list({ after: since, days: 400, limit: 1 })),
    ]).then(([rounds, todos, look, changes]) => {
      rounds ??= [];
      const open = rounds.filter((r) => r.can_decide && !r.finished_at && r.blocking > 0);
      const most = [...open].sort((a, b) => b.blocking - a.blocking)[0];
      setWork({
        decide: open.reduce((n, r) => n + r.blocking, 0),
        decideRound: most?.id ?? null,
        todos: todos?.mine_open ?? 0,
        overdue: todos?.mine_overdue ?? 0,
        look: look?.total ?? 0,
        changes: changes?.total ?? 0,
        changesSince: since,
      });
    });
  }, [mine]);
  useEffect(load, [load]);
  useActivePolling(load, POLL_MS, true);
  return work;
}
