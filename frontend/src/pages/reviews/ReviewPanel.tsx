import { useEffect, useState } from "react";

import type { ReviewDecisionKind, ReviewItem } from "@/api/client";
import Button from "@/components/Button";
import { decisionClass } from "@/components/chips";
import { GrantExtras, GrantFacts, GrantReasons, useGrantDetail } from "@/components/grant/GrantParts";
import { BADGE, BADGE_TONE, CAPTION, FORM_ROW, LEVEL_PILL, WHO_ACCENT, cx } from "@/components/classes";
import { grantHref } from "@/pages/grants/grantUtils";
import { principalHref, typeLabel } from "@/pages/principals/principalUtils";
import { scopeHref, scopeLabel } from "@/pages/scopes/scopeUtils";
import { LEVEL_INFO } from "@/pages/scopes/whoUtils";

import { DECISION_WORD, decisionsFor, subjectLine } from "./reviewUtils";
import { OWNER_CATEGORIES, SECRET_CATEGORIES } from "./reviewPanelUtils";

const MUTED = cx(CAPTION, "text-quaternary");
/** Opens beside the review, so the review stays where it was. */
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
const NOTE_INPUT = "flex-[1_1_240px] tracking-normal";

export type Asking = "ask" | "change" | null;

/**
 * Everything needed to decide on one review item, beside the list: what it
 * allows, where, since when, how it is used, why it is here, the advice, and
 * the decisions. Details open here; the full grant page opens in a new tab.
 */
export default function ReviewPanel({
  item: i,
  canDecide,
  busy,
  asking,
  onChoose,
  onSubmitNote,
  onCancelNote,
}: {
  item: ReviewItem;
  canDecide: boolean;
  busy: boolean;
  asking: Asking;
  onChoose: (d: ReviewDecisionKind) => void;
  onSubmitNote: (kind: "ask" | "change", note: string | null) => void;
  onCancelNote: () => void;
}) {
  const { grant, missing } = useGrantDetail(i.grant_id);
  const [note, setNote] = useState(i.note ?? "");
  const gone = i.gone_at !== null;

  useEffect(() => {
    setNote(i.note ?? (i.suggested === "change" ? (i.suggested_title ?? "") : ""));
  }, [i.id, i.note, i.suggested, i.suggested_title]);

  const kinds = i.kind === "owner" ? OWNER_CATEGORIES : i.kind === "secret" ? SECRET_CATEGORIES : null;

  return (
    <article aria-label="The item to decide" className="flex flex-col gap-3">
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <a href={principalHref(i.principal_id)} {...NEW_TAB} className="text-lg font-semibold [overflow-wrap:anywhere]">
            {i.principal_name ?? i.principal_id}
          </a>
          <span className={MUTED}>{typeLabel(i.principal_type)}</span>
          {i.kind === "owner" && <span className={cx(BADGE, BADGE_TONE.yours)}>owner</span>}
          {i.kind === "secret" && <span className={cx(BADGE, BADGE_TONE.yours)}>{i.detail?.kind ?? "secret"}</span>}
          <span className={cx(LEVEL_PILL, WHO_ACCENT[i.level])}>{LEVEL_INFO[i.level].title}</span>
          {i.carried && <span className={cx(BADGE, BADGE_TONE.done)}>kept last month</span>}
          {gone && <span className={cx(BADGE, BADGE_TONE.done)}>removed in Azure</span>}
        </div>
        <p className="m-0 mt-1 [overflow-wrap:anywhere]">
          {subjectLine(i) ?? (i.role_name ?? "A role")} on{" "}
          <a href={scopeHref(i.scope)} {...NEW_TAB}>
            {scopeLabel(i.scope, i.scope_name)}
          </a>
        </p>
        {i.moved_from_scope && (
          <p className={cx(MUTED, "m-0 mt-1")}>
            {i.kind === "owner" ? "The person responsible for " : "The person responsible for "}
            {i.moved_from_name ?? i.moved_from_scope}
            {i.kind === "owner" ? " is this owner" : " holds this access"}, so it comes to you rather than to them.
          </p>
        )}
      </header>

      <GrantFacts grant={grant} level={i.level} />
      <GrantReasons grant={grant} missing={missing} categories={kinds} />

      {i.suggested && !i.decision && !gone && (
        <p className={cx("m-0 border-l-[3px] pl-2 text-sm", i.suggested === "keep" ? "border-l-(--accent-green)" : "border-l-(--accent-orange)")}>
          <span className={MUTED}>Advice:</span> {i.suggested_title}{" "}
          <span className={MUTED}>
            · suggests <strong>{DECISION_WORD[i.suggested]}</strong>
            {i.suggested_rule && ` · ${i.suggested_rule.split(" ")[0]}`}
          </span>
          {grant?.advice?.why && i.kind !== "owner" && i.kind !== "secret" && (
            <span className="block text-tertiary">{grant.advice.why}</span>
          )}
        </p>
      )}

      {i.note && !asking && <p className={cx(CAPTION, "m-0")}>Note: {i.note}</p>}
      {i.decision && (
        <p className={cx(MUTED, "m-0")}>
          {DECISION_WORD[i.decision]}
          {i.decided_by_name && ` · ${i.decided_by_name}`}
        </p>
      )}
      {i.decision === "remove" && (
        <code className="block rounded-[4px] bg-(--bg-input) px-2 py-1 text-[0.75rem] whitespace-pre-wrap [overflow-wrap:anywhere]">
          {i.remove_command}
        </code>
      )}

      {canDecide && !gone && (
        <div className={FORM_ROW}>
          {decisionsFor(i.kind).map((d, n) => (
            <button
              key={d}
              type="button"
              className={decisionClass(d, i.decision === d, !!i.suggested && !i.decision && i.suggested === d)}
              aria-pressed={i.decision === d}
              aria-keyshortcuts={String(["keep", "remove", "change", "ask"].indexOf(d) + 1)}
              title={`Key ${["keep", "remove", "change", "ask"].indexOf(d) + 1}`}
              disabled={busy}
              onClick={() => onChoose(d)}
            >
              {DECISION_WORD[d]}
              <span className="sr-only"> (key {n + 1})</span>
            </button>
          ))}
        </div>
      )}
      {asking && (
        <form
          className={FORM_ROW}
          onSubmit={(e) => {
            e.preventDefault();
            onSubmitNote(asking, note.trim() || null);
          }}
        >
          <input
            autoFocus
            className={NOTE_INPUT}
            placeholder={
              asking === "change"
                ? i.kind === "secret"
                  ? "How to replace it: a secret valid a year, sign-in without a secret…"
                  : "What to change: PIM, a smaller role, another place…"
                : "What to ask (optional)"
            }
            aria-label={asking === "change" ? "What to change" : "What to ask"}
            value={note}
            maxLength={2000}
            required={asking === "change"}
            onChange={(e) => setNote(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && onCancelNote()}
          />
          <Button variant="primary" size="sm" type="submit" disabled={asking === "change" && !note.trim()}>
            {asking === "change" ? "Mark to change" : "Mark as a question"}
          </Button>
          <Button size="sm" type="button" onClick={onCancelNote}>
            Cancel
          </Button>
        </form>
      )}

      <footer className="flex flex-col gap-2 border-t border-t-secondary pt-3">
        <GrantExtras grant={grant} showMembers={i.kind !== "owner"} />
        <div className="flex flex-wrap items-center gap-3">
          <a href={grantHref(i.grant_id)} {...NEW_TAB} className="text-sm">
            Full grant page ↗
          </a>
          <span className={MUTED}>1–4 to decide · J / K to move</span>
        </div>
      </footer>
    </article>
  );
}
