import { useEffect, useRef } from "react";

import type { ReviewItem } from "@/api/client";
import { CAPTION, cx } from "@/components/classes";
import { typeLabel } from "@/pages/principals/principalUtils";
import { scopeLabel } from "@/pages/scopes/scopeUtils";

import { GROUPS, type GroupKey } from "./reviewGroups";
import { DECISION_WORD } from "./reviewUtils";

const ROW = "block w-full cursor-pointer border-0 border-l-[3px] border-l-transparent bg-transparent px-3 py-1.5 text-left";
const ROW_ON = "border-l-(--accent-blue) bg-brand-secondary";

function rowSub(i: ReviewItem): string {
  const place = scopeLabel(i.scope, i.scope_name);
  if (i.kind === "owner") return `owner of ${i.detail?.object_name ?? "an app"} · ${place}`;
  if (i.kind === "secret") return `${i.detail?.kind ?? "secret"} of ${i.detail?.object_name ?? "an app"} · ${place}`;
  return `${i.role_name ?? "a role"} · ${place}`;
}

function rowState(i: ReviewItem): string | null {
  if (i.decision) return DECISION_WORD[i.decision];
  if (i.suggested && i.suggested !== "keep") return `advice: ${DECISION_WORD[i.suggested].toLowerCase()}`;
  return null;
}

/** The review's items, grouped by what they ask of the reviewer; a click selects one. */
export default function ReviewList({
  groups,
  folded,
  onFold,
  selected,
  onSelect,
}: {
  groups: Record<GroupKey, ReviewItem[]>;
  folded: Record<GroupKey, boolean>;
  onFold: (g: GroupKey) => void;
  selected: number | null;
  onSelect: (id: number) => void;
}) {
  const rows = useRef(new Map<number, HTMLButtonElement>());
  useEffect(() => {
    if (selected !== null) rows.current.get(selected)?.scrollIntoView?.({ block: "nearest" });
  }, [selected]);

  return (
    <nav aria-label="Items of this review" className="flex flex-col py-2">
      {GROUPS.map((g) => {
        const items = groups[g.key];
        if (items.length === 0) return null;
        const open = !folded[g.key];
        return (
          <section key={g.key} className="mb-2">
            <button
              type="button"
              className="flex w-full cursor-pointer items-center gap-2 border-0 bg-transparent px-3 py-1.5 text-left"
              aria-expanded={open}
              title={g.hint}
              onClick={() => onFold(g.key)}
            >
              <span aria-hidden="true" className="w-3 text-tertiary">
                {open ? "▾" : "▸"}
              </span>
              <span className="text-sm font-semibold text-secondary">{g.title}</span>
              <span className={CAPTION}>{items.length}</span>
            </button>
            {open && (
              <ul className="m-0 list-none p-0">
                {items.map((i) => {
                  const state = rowState(i);
                  return (
                    <li key={i.id}>
                      <button
                        type="button"
                        ref={(el) => {
                          if (el) rows.current.set(i.id, el);
                          else rows.current.delete(i.id);
                        }}
                        className={cx(ROW, selected === i.id && ROW_ON)}
                        aria-current={selected === i.id ? "true" : undefined}
                        onClick={() => onSelect(i.id)}
                      >
                        <span className="block truncate text-sm font-medium text-primary">
                          {i.principal_name ?? i.principal_id}
                          <span className="font-normal text-quaternary"> · {typeLabel(i.principal_type)}</span>
                        </span>
                        <span className={cx(CAPTION, "block truncate")}>
                          {rowSub(i)}
                          {state && <span className="text-quaternary"> · {state}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </nav>
  );
}
