import { useEffect, useState } from "react";

import { api, type CapabilityLevel, type GrantDetail, type PrincipalMember } from "@/api/client";
import { linkButtonClass } from "@/components/chips";
import { BADGE, BADGE_TONE, CAPTION, cx } from "@/components/classes";
import { credentialText, lastChangeText, originText, signInText } from "@/pages/grants/grantUtils";
import { CATEGORY_LABEL } from "@/pages/scopes/scopeUtils";
import { LEVEL_INFO } from "@/pages/scopes/whoUtils";

/**
 * The parts of a grant shown beside a list, the same everywhere: in a review's
 * panel and in the grant side panel opened from any page.
 */

const MUTED = cx(CAPTION, "text-quaternary");
const FACT = "rounded-lg bg-secondary px-3 py-2";

/** Grants already fetched, by grant id: moving back and forth costs nothing. */
const cache = new Map<string, GrantDetail>();

/** ``grant``: null while loading; ``missing``: the latest check no longer has it. */
export function useGrantDetail(grantId: string | null): { grant: GrantDetail | null; missing: boolean } {
  const [state, setState] = useState<{ id: string | null; grant: GrantDetail | null; missing: boolean }>(() => ({
    id: grantId,
    grant: grantId ? (cache.get(grantId) ?? null) : null,
    missing: false,
  }));
  useEffect(() => {
    if (!grantId) return;
    const known = cache.get(grantId);
    setState({ id: grantId, grant: known ?? null, missing: false });
    if (known) return;
    let live = true;
    api.grants
      .detail(grantId)
      .then((g) => {
        cache.set(grantId, g);
        if (live) setState({ id: grantId, grant: g, missing: false });
      })
      .catch(() => live && setState({ id: grantId, grant: null, missing: true }));
    return () => {
      live = false;
    };
  }, [grantId]);
  return state.id === grantId ? { grant: state.grant, missing: state.missing } : { grant: null, missing: false };
}

/** After a decision: the next look fetches the grant again. */
export function forgetGrant(grantId: string): void {
  cache.delete(grantId);
}

/** It can · Given · Used, in three small boxes. */
export function GrantFacts({ grant, level }: { grant: GrantDetail | null; level?: CapabilityLevel }) {
  const shown = grant?.level ?? level;
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-2">
      <div className={FACT}>
        <div className={MUTED}>It can</div>
        <div className="text-sm">{shown ? LEVEL_INFO[shown].title : "…"}</div>
      </div>
      <div className={FACT}>
        <div className={MUTED}>Given</div>
        <div className="text-sm">{grant ? (originText(grant) ?? "Not recorded by Azure") : "…"}</div>
      </div>
      <div className={FACT}>
        <div className={MUTED}>Used</div>
        <div className="text-sm">
          {grant ? (grant.sign_in ? signInText(grant.sign_in) : lastChangeText(grant.last_activity_at)) : "…"}
        </div>
      </div>
    </div>
  );
}

/** "Why it's here": the grant's findings, in plain words; ``categories`` narrows them. */
export function GrantReasons({
  grant,
  missing,
  categories,
}: {
  grant: GrantDetail | null;
  missing: boolean;
  categories?: string[] | null;
}) {
  const reasons = (grant?.findings ?? []).filter((f) => !categories || categories.includes(f.category));
  return (
    <section>
      <h3 className={cx(MUTED, "m-0 mb-1 font-semibold")}>Why it&apos;s here</h3>
      {missing ? (
        <p className="m-0 text-sm text-tertiary">The grant is no longer in the latest check.</p>
      ) : !grant ? (
        <p className="m-0 text-sm text-quaternary">Loading…</p>
      ) : reasons.length === 0 ? (
        <p className="m-0 text-sm text-tertiary">Nothing flags it.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {reasons.map((f) => (
            <li key={f.fingerprint} className="text-sm">
              <span className={cx(BADGE, f.severity === "high" ? BADGE_TONE.sevHigh : BADGE_TONE.sevMedium)}>
                {CATEGORY_LABEL[f.category] ?? f.category}
              </span>{" "}
              <span className="text-secondary">{f.detail}</span>
              {f.status !== "open" && <span className="text-quaternary"> · {f.status.replace("_", " ")}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** What the role allows and doesn't, from the grant's powers. */
export function GrantPowers({ grant }: { grant: GrantDetail }) {
  return (
    <section>
      <h3 className={cx(MUTED, "m-0 mb-1 font-semibold")}>What {grant.role_name ?? "the role"} allows</h3>
      <ul className="m-0 flex list-none flex-col gap-0.5 p-0 text-sm">
        {grant.powers.map((p) => (
          <li key={p.key} className={p.allowed ? "text-primary" : "text-quaternary"}>
            {p.allowed ? "✓" : "–"} {p.label}
            {p.detail && <span className="text-tertiary"> · {p.detail}</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Group members (on demand), owners and secrets: the details that used to need a page. */
export function GrantExtras({ grant, showMembers }: { grant: GrantDetail | null; showMembers: boolean }) {
  const [members, setMembers] = useState<PrincipalMember[] | null>(null);
  const principalId = grant?.principal_id;
  useEffect(() => setMembers(null), [principalId]);
  if (!grant) return null;
  function toggle() {
    if (members) return setMembers(null);
    api.principals
      .detail(grant!.principal_id)
      .then((d) => setMembers(d.members ?? []))
      .catch(() => setMembers([]));
  }
  return (
    <>
      {showMembers && grant.principal_type === "Group" && (
        <div>
          <button type="button" className={linkButtonClass(true)} onClick={toggle}>
            {members
              ? "Hide who is in the group"
              : `Who is in the group${grant.member_count != null ? ` (${grant.member_count})` : ""}`}
          </button>
          {members && (
            <p className={cx(CAPTION, "m-0 mt-1")}>
              {members.length === 0
                ? "No members could be shown."
                : members.slice(0, 20).map((m) => m.member_name ?? m.member_id).join(", ") +
                  (members.length > 20 ? ` and ${members.length - 20} more` : "")}
            </p>
          )}
        </div>
      )}
      {(grant.owners?.length ?? 0) > 0 && (
        <p className={cx(CAPTION, "m-0")}>
          <span className="font-semibold">Owners:</span> {grant.owners!.map((o) => o.owner_name ?? o.owner_id).join(", ")}
        </p>
      )}
      {(grant.credentials?.length ?? 0) > 0 && (
        <p className={cx(CAPTION, "m-0")}>
          <span className="font-semibold">Secrets:</span> {grant.credentials!.map((c) => credentialText(c)).join(" · ")}
        </p>
      )}
    </>
  );
}
