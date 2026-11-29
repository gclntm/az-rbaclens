import {
  createContext,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Link, useLocation } from "react-router-dom";

import { api, type ReviewDecisionKind, type ReviewRef } from "@/api/client";
import Button from "@/components/Button";
import { decisionClass } from "@/components/chips";
import { CAPTION, FORM_ROW, LEVEL_PILL, WHO_ACCENT, cx } from "@/components/classes";
import CloseButton from "@/components/CloseButton";
import { useToast } from "@/components/Toast";
import { grantHref } from "@/pages/grants/grantUtils";
import { principalHref, typeLabel } from "@/pages/principals/principalUtils";
import { DECISION_WORD, periodLabel } from "@/pages/reviews/reviewUtils";
import { scopeHref, scopeLabel } from "@/pages/scopes/scopeUtils";
import { LEVEL_INFO } from "@/pages/scopes/whoUtils";

import { forgetGrant, GrantExtras, GrantFacts, GrantPowers, GrantReasons, useGrantDetail } from "./GrantParts";

/**
 * The grant side panel: a click on a grant anywhere in a list shows it over the
 * right edge, so the list stays where it was. Not modal: clicking another
 * grant switches the panel; Escape or × closes it. The full page opens in a new
 * tab; a Ctrl / Cmd click on a grant link opens it there directly.
 */

const MUTED = cx(CAPTION, "text-quaternary");
const NEW_TAB = { target: "_blank", rel: "noopener noreferrer" } as const;
const PANEL =
  "fixed top-0 right-0 z-40 m-0 flex h-dvh w-[min(460px,100vw)] flex-col gap-3 overflow-y-auto " +
  "border-l border-l-secondary bg-primary px-5 pt-0 pb-6 shadow-xl outline-hidden " +
  "duration-200 animate-in slide-in-from-right motion-reduce:animate-none print:hidden";

type Ctx = { open: (grantId: string) => void; close: () => void; current: string | null };
const GrantDrawerContext = createContext<Ctx | null>(null);

export function useGrantDrawer(): Ctx | null {
  return useContext(GrantDrawerContext);
}

export function GrantDrawerProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<string | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const { pathname } = useLocation();

  const open = useCallback((grantId: string) => {
    if (document.activeElement instanceof HTMLElement) opener.current = document.activeElement;
    setCurrent(grantId);
  }, []);
  const close = useCallback(() => {
    setCurrent(null);
    opener.current?.focus?.();
  }, []);
  // Another page: the panel was about the one we left.
  useEffect(() => setCurrent(null), [pathname]);

  return (
    <GrantDrawerContext.Provider value={{ open, close, current }}>
      {children}
      {current && <GrantPanel grantId={current} onClose={close} />}
    </GrantDrawerContext.Provider>
  );
}

/**
 * A link to a grant that opens the side panel. Still a real link: Ctrl / Cmd /
 * middle click opens the full page in a new tab, and without the provider
 * (tests, print) it is a plain link.
 */
export function GrantLink({
  grantId,
  children,
  className,
  title,
}: {
  grantId: string;
  children: ReactNode;
  className?: string;
  title?: string;
}) {
  const drawer = useGrantDrawer();
  function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (!drawer || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    drawer.open(grantId);
  }
  return (
    <a
      href={grantHref(grantId)}
      onClick={onClick}
      className={className}
      title={title}
      aria-current={drawer?.current === grantId ? "true" : undefined}
    >
      {children}
    </a>
  );
}

function GrantPanel({ grantId, onClose }: { grantId: string; onClose: () => void }) {
  const { grant, missing } = useGrantDetail(grantId);
  const [reload, setReload] = useState(0);
  const ref = useRef<HTMLElement>(null);
  const titleId = useId();

  useEffect(() => {
    ref.current?.focus();
  }, [grantId]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside ref={ref} className={PANEL} role="dialog" aria-modal="false" aria-labelledby={titleId} tabIndex={-1}>
      <header className="sticky top-0 z-1 -mx-5 flex items-center gap-2 border-b border-secondary bg-primary py-2 pr-2 pl-5">
        <h2 id={titleId} className="m-0 min-w-0 flex-1 truncate text-base font-semibold">
          {grant ? `${grant.role_name ?? "A role"} → ${grant.principal_name ?? grant.principal_id}` : "Grant"}
        </h2>
        <CloseButton label="Close the grant" onClick={onClose} />
      </header>

      {missing && <p className="m-0 text-sm text-tertiary">This grant is no longer in the latest check.</p>}
      {grant && (
        <>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to={principalHref(grant.principal_id)} className="font-semibold [overflow-wrap:anywhere]">
                {grant.principal_name ?? grant.principal_id}
              </Link>
              <span className={MUTED}>{typeLabel(grant.principal_type)}</span>
              <span className={cx(LEVEL_PILL, WHO_ACCENT[grant.level])}>{LEVEL_INFO[grant.level].title}</span>
            </div>
            <p className="m-0 mt-1 text-sm [overflow-wrap:anywhere]">
              {grant.role_name ?? "A role"} on{" "}
              <Link to={scopeHref(grant.scope)}>{scopeLabel(grant.scope, grant.scope_name)}</Link>
              {grant.inside_count > 0 && <span className="text-tertiary"> and {grant.inside_count} places inside</span>}
            </p>
          </div>
          <GrantFacts grant={grant} />
          <GrantReasons grant={grant} missing={false} />
          {grant.advice && grant.advice.weight !== "info" && (
            <p className="m-0 border-l-[3px] border-l-(--accent-orange) pl-2 text-sm">
              <span className={MUTED}>Advice:</span> {grant.advice.title}
              <span className="block text-tertiary">{grant.advice.why}</span>
            </p>
          )}
          {grant.review && (
            <ReviewDecide
              key={`${grantId}-${reload}`}
              review={grant.review}
              onDone={() => {
                forgetGrant(grantId);
                setReload((n) => n + 1);
              }}
            />
          )}
          <GrantPowers grant={grant} />
          <div className="flex flex-col gap-2 border-t border-t-secondary pt-3">
            <GrantExtras grant={grant} showMembers />
            <a href={grantHref(grantId)} {...NEW_TAB} className="text-sm">
              Full grant page ↗
            </a>
          </div>
        </>
      )}
      {!grant && !missing && <p className={MUTED}>Loading…</p>}
    </aside>
  );
}

/** This month's review of the grant: decide here when it is yours to decide. */
function ReviewDecide({ review, onDone }: { review: ReviewRef; onDone: () => void }) {
  const { showToast } = useToast();
  const [decision, setDecision] = useState<ReviewDecisionKind | null>(review.decision);
  const [asking, setAsking] = useState<"ask" | "change" | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  async function decide(d: ReviewDecisionKind | null, text?: string | null) {
    setBusy(true);
    try {
      await api.reviews.decide(review.round_id, review.item_id, d, text);
      setDecision(d);
      setAsking(null);
      onDone();
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-secondary px-3 py-2">
      <p className={cx(MUTED, "m-0 mb-2")}>
        In the{" "}
        <Link to={`/reviews/${review.round_id}?item=${review.item_id}`}>{periodLabel(review.period)} review</Link>
        {review.reviewer_name && ` · ${review.reviewer_name}`}
        {decision && ` · ${DECISION_WORD[decision]}`}
      </p>
      {review.can_decide && (
        <div className={FORM_ROW}>
          {(["keep", "remove", "change", "ask"] as ReviewDecisionKind[]).map((d) => (
            <button
              key={d}
              type="button"
              disabled={busy}
              className={decisionClass(d, decision === d)}
              aria-pressed={decision === d}
              onClick={() => {
                const next = decision === d ? null : d;
                if (next === "change" || next === "ask") setAsking(next);
                else void decide(next);
              }}
            >
              {DECISION_WORD[d]}
            </button>
          ))}
        </div>
      )}
      {asking && (
        <form
          className={cx(FORM_ROW, "mt-2")}
          onSubmit={(e) => {
            e.preventDefault();
            void decide(asking, note.trim() || null);
          }}
        >
          <input
            autoFocus
            className="flex-[1_1_200px] tracking-normal"
            aria-label={asking === "change" ? "What to change" : "What to ask"}
            placeholder={asking === "change" ? "What to change: PIM, a smaller role…" : "What to ask (optional)"}
            value={note}
            required={asking === "change"}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button variant="primary" size="sm" type="submit" disabled={asking === "change" && !note.trim()}>
            {asking === "change" ? "Mark to change" : "Mark as a question"}
          </Button>
          <Button size="sm" type="button" onClick={() => setAsking(null)}>
            Cancel
          </Button>
        </form>
      )}
    </section>
  );
}
