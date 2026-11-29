import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";

import { BADGE, BADGE_TONE, CARD, CAPTION, EMPTY_STATE, FORM_ROW, cx } from "@/components/classes";
import Button from "@/components/Button";
import { api, type ReviewDecisionKind, type ReviewItem, type ReviewRoundDetail } from "@/api/client";
import DownloadLink from "@/components/DownloadLink";
import { useToast } from "@/components/Toast";
import { Breadcrumbs, PageHeader, SectionCard } from "@/components/PageTemplate";
import { scopeHref } from "@/pages/scopes/scopeUtils";

import ReviewList from "./ReviewList";
import ReviewPanel, { type Asking } from "./ReviewPanel";
import {
  decisionForKey,
  GROUPS,
  type GroupKey,
  grouped,
  groupOf,
  moveFrom,
  nextToDecide,
} from "./reviewGroups";
import {
  bar,
  decided,
  dueText,
  forgetReview,
  nextDecision,
  rememberReview,
  removeCommands,
  roundPlace,
  roundTitle,
} from "./reviewUtils";


/** A review's decisions as one bar: kept, to remove, to change, to ask. */
const REVIEW_BAR = "flex h-1.5 overflow-hidden rounded-full bg-tertiary";
const BAR_KEEP = "bg-(--accent-green)";
const BAR_REMOVE = "bg-(--accent-red)";
const BAR_CHANGE = "bg-(--accent-blue)";
const BAR_ASK = "bg-(--accent-orange)";
/** A block that is the page's first <div>: left out on paper. */
const PRINT_SKIP_IF_FIRST = "print:[.page-content>&:first-of-type]:hidden";
const MUTED_CAPTION = cx(CAPTION, "text-quaternary");
const HELP_P = "mx-0 mt-0 mb-1 leading-[1.5]";

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

/** One month's review of one place: Keep / Remove / Ask per grant. Route: /reviews/:id. */
export default function ReviewPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const rid = Number(id);
  const { showToast } = useToast();
  const [data, setData] = useState<ReviewRoundDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sp, setSp] = useSearchParams();
  const [busy, setBusy] = useState<number | null>(null);
  const [confirmAccept, setConfirmAccept] = useState(false);
  const [asking, setAsking] = useState<Asking>(null);
  const [folded, setFolded] = useState<Record<GroupKey, boolean>>(
    () => Object.fromEntries(GROUPS.map((x) => [x.key, x.folded])) as Record<GroupKey, boolean>,
  );
  const wanted = Number(sp.get("item")) || null;

  const load = useCallback(() => {
    api.reviews
      .detail(rid)
      .then((d) => {
        setData(d);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [rid]);
  useEffect(load, [load]);

  const g = useMemo(() => grouped(data?.items ?? []), [data]);
  // The order J / K follow: the open groups, top to bottom.
  const order = useMemo(
    () => GROUPS.filter((x) => !folded[x.key]).flatMap((x) => g[x.key].map((i) => i.id)),
    [g, folded],
  );
  const current =
    data?.items.find((i) => i.id === wanted) ?? g.needs[0] ?? g.asked[0] ?? null;

  const select = useCallback(
    (id: number | null) => {
      setAsking(null);
      setSp(
        (prev) => {
          const next = new URLSearchParams(prev);
          if (id === null) next.delete("item");
          else next.set("item", String(id));
          return next;
        },
        { replace: true },
      );
    },
    [setSp],
  );

  // Remember the review, so a bar elsewhere in the app leads back to it.
  useEffect(() => {
    if (!data) return;
    if (data.finished_at) forgetReview(data.id);
    else
      rememberReview({
        id: data.id,
        title: roundTitle(data),
        left: g.needs.length + g.asked.length,
        item: current?.id ?? null,
      });
  }, [data, g, current?.id]);

  async function decide(item: ReviewItem, decision: ReviewDecisionKind | null, note?: string | null) {
    setBusy(item.id);
    try {
      await api.reviews.decide(rid, item.id, decision, note);
      if (decision && data && groupOf(item) === "needs") select(nextToDecide(data.items, item.id));
      load();
    } catch (e) {
      showToast((e as Error).message, "error");
    } finally {
      setBusy(null);
    }
  }

  function choose(item: ReviewItem, d: ReviewDecisionKind) {
    const next = nextDecision(item.decision, d);
    if (next === "ask" || next === "change") setAsking(next);
    else void decide(item, next);
  }

  // Keys: J / K to move, 1 to 4 to decide; never while typing.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.metaKey || e.ctrlKey || e.altKey || !t) return;
      if (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName)) return;
      if (e.key === "j" || e.key === "k") {
        e.preventDefault();
        select(moveFrom(order, current?.id ?? null, e.key === "j" ? 1 : -1));
        return;
      }
      if (current && data?.can_decide && !current.gone_at && busy === null) {
        const d = decisionForKey(e.key, current);
        if (d) {
          e.preventDefault();
          choose(current, d);
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function acceptKeeps() {
    setConfirmAccept(false);
    try {
      const c = await api.reviews.acceptAdvice(rid, "keep");
      showToast(`${c.keep} kept, as the advice says`, "success");
      load();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  }

  async function finish() {
    try {
      await api.reviews.finish(rid);
      const made = (data?.items ?? []).filter((i) => (i.decision === "remove" || i.decision === "change") && !i.gone_at).length;
      forgetReview(rid);
      if (made > 0) {
        showToast(`Review finished: ${made} ${made === 1 ? "change" : "changes"} to make in Azure`, "success");
        navigate(`/todos?round=${rid}`);
        return;
      }
      showToast("Review finished", "success");
      load();
    } catch (e) {
      showToast((e as Error).message, "error");
    }
  }

  function copyCommands() {
    if (!data) return;
    navigator.clipboard
      ?.writeText(removeCommands(data.items))
      .then(() => showToast("Commands copied. Review them before running.", "success"))
      .catch(() => showToast("Could not copy", "error"));
  }

  if (error && !data) {
    return (
      <div className={cx(CARD, PRINT_SKIP_IF_FIRST)}>
        <p className="my-[1em] text-error-primary">{error.startsWith("404") ? "This review does not exist." : `Could not load: ${error}`}</p>
        <Link to="/reviews">← Reviews</Link>
      </div>
    );
  }
  if (!data) return <div className={cx(CARD, "text-quaternary", PRINT_SKIP_IF_FIRST)}>Loading review…</div>;

  const b = bar(data);
  const reviewable = data.progress.total - data.progress.gone;
  const toRemove = data.items.filter((i) => i.decision === "remove" && !i.gone_at).length;
  const toChange = data.items.filter((i) => i.decision === "change" && !i.gone_at).length;

  return (
    <>
      <Breadcrumbs items={[{ label: "Reviews", to: "/reviews" }, { label: roundTitle(data) }]} />
      <PageHeader
        title={roundTitle(data)}
        sub={
          <>
            Opened {formatDay(data.opened_at)}, due {formatDay(data.due_at)} ({data.finished_at ? "finished" : dueText(data.due_at)}) ·{" "}
            {data.scope_id ? (
              <Link to={scopeHref(data.scope_id)}>{roundPlace(data)}</Link>
            ) : (
              roundPlace(data)
            )}{" "}
            and everything inside it that nobody else reviews · reviewer: {data.reviewer_name ?? "—"}
          </>
        }
        actions={
          data.finished_at ? (
            <span className={cx(BADGE, BADGE_TONE.done)}>Finished{data.finished_by_name ? ` by ${data.finished_by_name}` : ""}</span>
          ) : (
            data.can_decide && (
              <Button
                variant="primary"
                size="sm"
                type="button"
                onClick={finish}
                disabled={data.blocking > 0}
                title={data.blocking > 0 ? `${data.blocking} still to decide or asked` : undefined}
              >
                Finish review
              </Button>
            )
          )
        }
      />


      <section className={cx(CARD, "p-0")}>
        <div className="flex flex-wrap items-center gap-3 border-b border-b-secondary px-4 py-3">
          <span className="text-sm font-semibold">
            {g.needs.length === 0 ? "Nothing needs you" : `${g.needs.length} need you`}
          </span>
          <span className={MUTED_CAPTION}>
            {g.asked.length > 0 && `${g.asked.length} asked · `}
            {g.keep.length} advised keep · {decided(data)} of {reviewable} decided
            {toRemove + toChange > 0 && ` · ${toRemove} to remove · ${toChange} to change in Azure`}
          </span>
          <span className="flex-1" />
          {!data.can_decide && !data.finished_at && (
            <span className={MUTED_CAPTION}>Only the reviewer or an admin can decide here.</span>
          )}
          {data.can_decide && g.keep.length > 0 && (
            confirmAccept ? (
              <>
                <span className="text-sm">Keep the {g.keep.length} the advice says to keep?</span>
                <Button variant="primary" size="sm" type="button" onClick={acceptKeeps}>
                  Keep them
                </Button>
                <Button size="sm" type="button" onClick={() => setConfirmAccept(false)}>
                  Cancel
                </Button>
              </>
            ) : (
              <Button size="sm" type="button" onClick={() => setConfirmAccept(true)}>
                Accept advice on {g.keep.length} to keep
              </Button>
            )
          )}
        </div>
        <span className={cx(REVIEW_BAR, "rounded-none")} aria-hidden="true">
          <span className={BAR_KEEP} style={{ width: `${b.keep}%` }} />
          <span className={BAR_REMOVE} style={{ width: `${b.remove}%` }} />
          <span className={BAR_CHANGE} style={{ width: `${b.change}%` }} />
          <span className={BAR_ASK} style={{ width: `${b.ask}%` }} />
        </span>
        <div className="grid grid-cols-[minmax(240px,320px)_minmax(0,1fr)] max-[960px]:grid-cols-[minmax(0,1fr)]">
          <div className="max-h-[calc(100vh-220px)] overflow-y-auto border-r border-r-secondary max-[960px]:max-h-[45vh] max-[960px]:border-r-0 max-[960px]:border-b max-[960px]:border-b-secondary">
            <ReviewList
              groups={g}
              folded={folded}
              onFold={(k) => setFolded({ ...folded, [k]: !folded[k] })}
              selected={current?.id ?? null}
              onSelect={select}
            />
          </div>
          <div className="min-w-0 p-5">
            {current ? (
              <ReviewPanel
                key={current.id}
                item={current}
                canDecide={data.can_decide}
                busy={busy === current.id}
                asking={asking}
                onChoose={(d) => choose(current, d)}
                onSubmitNote={(kind, note) => {
                  setAsking(null);
                  void decide(current, kind, note);
                }}
                onCancelNote={() => setAsking(null)}
              />
            ) : (
              <p className={cx("my-[1em]", EMPTY_STATE)}>
                {g.needs.length === 0 ? "Nothing left that needs you. Finish the review when you're ready." : "Pick an item on the left."}
              </p>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(300px,1fr))] gap-6">
        <SectionCard
          icon="todo"
          title="To remove or change"
          hint="RBAC Lens never changes Azure. Finishing the review turns each remove and change into a to-do, with a ready-to-run command; the next daily check ticks it off."
          actions={
            <span className={MUTED_CAPTION}>
              {toRemove} · {toChange}
            </span>
          }
        >
          {data.finished_at && (toRemove > 0 || toChange > 0) && (
            <p className="my-[1em]">
              <Link to={`/todos?round=${data.id}`}>See the to-dos of this review →</Link>
            </p>
          )}
          <div className={FORM_ROW}>
            <Button size="sm" type="button" onClick={copyCommands} disabled={toRemove === 0}>
              Copy commands
            </Button>
            <DownloadLink href={api.reviews.exportUrl(rid)}>Export list</DownloadLink>
          </div>
        </SectionCard>
        <SectionCard icon="history" title="How to read this">
          <div className={MUTED_CAPTION}>
            <p className={HELP_P}>A grant is reviewed on the place where it was given. Access inherited from above is reviewed there.</p>
            <p className={HELP_P}>Azure never records reads. Someone who only looks, or only reads data, shows no change, so ask before removing.</p>
            <p className={HELP_P}>A grant kept last month and unchanged since starts as kept.</p>
            <p className={HELP_P}>Nobody reviews their own access: it comes to the next person responsible above, or to the admins.</p>
            <p className={HELP_P}>
              <strong>Ask</strong> keeps the item open, with a reminder in 7 days. When email is connected, the person
              is asked by email (Settings › Notifications).
            </p>
          </div>
        </SectionCard>
      </div>
    </>
  );
}
