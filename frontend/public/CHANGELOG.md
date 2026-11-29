# Changelog

Release notes for RBAC Lens. New notes go under the unversioned
`## YYYY-MM-DD` heading at the top (add one if the top section already
carries a version). `make release V=X.Y.Z` turns that heading into
`## [X.Y.Z] - YYYY-MM-DD`, bumps the version and tags `vX.Y.Z` — see
[README-MAKE.md](README-MAKE.md) and `scripts/release.sh`.

## [0.37.1] - 2026-11-29

- **The frontend image carries nginx 1.30.8.** It now builds on the official
  nginx image, made to run as nginx's own user (uid 101, port 8080, as
  before), instead of `nginx-unprivileged`, which still shipped 1.30.6 with
  four critical vulnerabilities fixed since. 0.37.0 stopped at the release's
  vulnerability scan and was never published; 0.37.1 carries its changes.

## [0.37.0] - 2026-11-28

- **A review is a workspace.** The list is grouped by what it asks of you:
  Needs you, Asked, Advice says keep (accepted at once), Decided. Beside it,
  a panel has everything needed to decide: what the grant allows, who gave
  it, how it is used, why it is flagged, the advice, the decisions. Deciding
  moves to the next item; J / K move, 1 to 4 decide. Details open in the
  panel; the full grant page in a new tab. The status tiles fold into its
  header, and "Accept advice" there applies only to what the advice says to
  keep.
- **A way back to your review** from anywhere in the app, to the item you
  were on.
- **Grant links open a side panel** on every list (an identity's access map
  and list, Who can do what, a place's access, Changes, Needs a look, To
  do): the grant, its review and its decisions, without leaving the page.
  Ctrl / Cmd click, or "Full grant page", opens the page in a new tab.
- **Home starts with Your work**: to decide, to do, to look at, and changes
  since your last visit; the side menu shows the same counts.
- **Needs a look, one block per person or app**, with each of its grants and
  reasons; a grant in your review says "Decide in your November review".
- **Pages hand over**: finishing a review lands on its to-dos ("Copy these
  commands"); a done to-do links to the change that confirms it.

## [0.36.1] - 2026-11-18

- **How it works** (`/help`, in the side menu): a page for newcomers on the
  workflow: the loop from the daily check to Needs a look, Reviews, To do
  and back; where to start depending on your role; the four review
  decisions; Mark reviewed, Accept risk and Snooze; and a few things good
  to know.
- **Owners and secrets in the monthly review.** What the owner and secret
  findings flag is now reviewed like a grant, each once, in the round of the
  strongest grant it reaches: an owner of an app or group (keep, remove, or
  ask the owner, who never reviews their own ownership) and an app's secret
  (keep, delete, replace, or ask). Removing one becomes a to-do with its
  command, closed by the next check once the owner or secret is gone. The
  report counts them under ISO 27001 5.18.
- **Undoing a Keep in a review reopens the findings it marked reviewed**, as
  does changing it to another decision. A decision someone made on the
  finding by hand since is kept.

## [0.36.0] - 2026-11-18

- **Owners of apps and groups.** An app's owner can add a secret to it and
  act as it; a group's owner decides its members. Neither showed as a grant.
  Each check now reads the owners of the apps and groups that hold access
  (Directory Readers is enough):
  - *Who can do what* says on the row how many own it ("2 owners can act as
    it", "1 owner decides its members"), beside the app or group, not counted
    in the levels;
  - an app's or group's page lists its **Owners**, and anyone's page what
    they **Own**; the grant page names the owners;
  - **Needs a look** flags apps and groups whose grant can change who has
    access or get keys and passwords when people, another app or a guest own
    them and gain power by it (owners who already hold that power there, and
    break-glass identities, are left out), with the commands that remove an
    owner;
  - the **Changes** page shows owners added and removed, with who did it from
    the Entra ID audit log (which now keeps owner entries too), including an
    owner added and removed between two checks.
- **Idle threshold** (Settings › Advice, 90 days by default): one setting
  for "not used" (no change recorded for that long, never longer than the
  Activity Log is kept) and for idle Entra admins. Saving it works out what
  needs a look again.
- **Idle Entra admins.** Each check reads when the people holding powerful
  access last signed in (with AuditLog.Read.All and Entra ID P1/P2). Someone
  holding a powerful Entra role all the time who hasn't signed in for the
  idle threshold needs a look (break-glass identities left out). The date
  shows on their page, their grants and the People list, to admins and the
  person only.
- **App secrets.** Each check reads the secrets and certificates of the apps
  holding a grant (dates only). An app's page lists them; an app holding a
  powerful grant needs a look when one is valid more than two years, or
  expired and still on file, with the commands to replace or delete it.
- `POST /settings/database/cleanup-scans` is gone, as announced in 0.35.0:
  Settings › Data kept (`/settings/data-kept`) replaces it.
- Owner history in the audit log starts with this version: a collection of
  the last 30 days started by hand reads the earlier entries once.

## [0.35.1] - 2026-11-18

- **Settings › Data kept: "Apply now" no longer drops unsaved changes.**
  Retention only ever uses saved values, so with an edited value the button
  now reads **Save and apply now**: it saves first (with the usual
  confirmation when data would go), then applies. Before, it ran with the
  saved values and the page then showed them, so an edited value seemed to
  go back to 0.

## [0.35.0] - 2026-11-18

- **Settings › Data kept**: how long each kind of data is kept, on one page,
  with how much is stored now (count, oldest, size) and a preview of what
  retention would delete before you save. Values saved there override the
  server's environment variables, which stay the defaults; each change is
  in the audit log with the values before and after.
- **Checks can be kept by time**, for an audit: "every check for 365 days",
  and at least the last N per place, whichever keeps more (new server
  default `SNAPSHOT_KEEP_DAYS`, 0).
- **The Entra ID audit log has its own retention** (`ENTRA_AUDIT_RETENTION_DAYS`,
  default as the Activity Log), and **folding routine app activity into
  daily counts is a setting** (`COMPACT_AFTER_DAYS`, default 4; or never).
- The Retention card and *Delete old checks* leave Settings › Database,
  which keeps the maintenance tools; `POST /settings/database/cleanup-scans`
  is deprecated.

## [0.34.1] - 2026-11-18

- **Entra role changes come straight from the Entra ID audit log**, not
  only from comparing two daily checks. The Changes page now shows what
  happened before the first check that read Entra ID (as far back as Entra
  keeps it, 30 days on P1/P2), and a role given and removed between two
  checks. One action recorded twice, by PIM and by the directory, is one
  change, credited to the person; PIM activations stay out.
- **Nothing to run by hand after an upgrade or a first install:** each
  hourly collection of the audit log fills in the Entra role changes from
  every entry on file, not only its own hour. The README's first steps, the
  feature guide and the upgrade notes now say what the Changes page covers
  and where its history starts, and the feature guide what deleting a
  check, a collection run or a schedule keeps.

## [0.34.0] - 2026-11-18

- **Entra ID is a place of its own**, at the top of Places: who holds which
  Entra role, standing, eligible through PIM or activated, directly or
  through a group. Some Entra roles lead straight into Azure access (a
  Global Administrator can make themselves User Access Administrator over
  every subscription), so they are on the same five levels as Azure roles,
  by what their permissions allow. The daily check of the Tenant Root Group
  reads them; the Directory Readers role the identity already has is
  enough. See [iam-access.md](iam-access.md#entra-id).
- **Needs a look on Entra roles:** an admin role held all the time instead
  of through PIM (break-glass identities left out), an app holding a
  powerful role, more than four Global Administrators, a powerful role
  through a group.
- **A powerful role held by a partner's group from another tenant**
  (delegated admin access, GDAP), Azure or Entra, needs a look: its members
  can't be seen from your tenant. Such a group is no longer reported as an
  identity that no longer exists, nor its access as unused. The advice suggests PIM; the to-dos remove an Entra role
  through Microsoft Graph.
- **The Changes page says who gave or removed an Entra role**, directly or
  through PIM, from the Entra ID audit log, and an identity's page lists the
  Entra roles it activated through PIM.
- **A PIM activation is no longer a change.** A check that ran while someone
  had activated a role, Entra or Azure, reported it as given, then removed
  the next day.
- Entra ID gets a responsible person and a monthly review; the report's
  privileged-access control counts its standing admin roles.

## [0.33.0] - 2026-11-18

- **The Changes page can say who added or removed a group member**, and
  exactly when. Joining a group is a change in Entra ID, which the Azure
  Activity Log never sees, so RBAC Lens can now read the Entra ID audit log
  (through Microsoft Graph, every hour) and keep its "Add member to group" and
  "Remove member from group" entries. It is optional: the identity needs the
  Graph application permission AuditLog.Read.All (read-only). RBAC Lens tries
  the log after each check and starts collecting once it can read it; Data &
  schedules says whether it can, and why not, with **Check now**. A member
  added to a group nested inside the one that holds access is matched too;
  a whole group nested into it still shows as "first seen". A change Entra
  records as made by an app (Teams or Outlook for Microsoft 365 groups,
  access packages, PIM, the AD sync) names the app. See
  [iam-access.md](iam-access.md#entra-id-audit-log).
- **Setting up the service identity, step by step**
  ([deployment.md](deployment.md#setting-up-the-service-identity)): every
  permission it needs in one table, Azure CLI commands and portal steps,
  and why a Microsoft Graph permission must be of the *Application* type.
  The README's quick start links to it.
- **Plans are no longer published.** Working plans are saved as
  `docs/plan-<topic>.md`, which git ignores.

## [0.32.2] - 2026-11-16

- **The README has a "First steps" section**, from a fresh install to the
  first analysis: what a check, an Activity Log collection and a schedule
  are, the identity to give it, the first check, the schedules it adds by
  itself, which pages to start the analysis from, and how to set up the
  monthly review.

## [0.32.1] - 2026-11-14

- **The frontend image installs Alpine's security updates** when it is
  built, as the backend does with Debian's: the nginx base image carried
  fixable vulnerabilities (one critical, in brotli).
- **The backend image no longer contains pip**, which is only needed to
  build it. pip bundles an old copy of setuptools' `pkg_resources` that
  scanners report as setuptools 70.3.0 (CVE-2025-47273). Both images now
  scan without a fixable high or critical vulnerability.
- **A time-dependent test is fixed:** the token-expiry test computed its
  times when the tests were collected, so it failed on slow machines.

## [0.32.0] - 2026-11-14

First public release. RBAC Lens was developed and used privately before
this (versions 0.1 to 0.31); this file starts here.

### What it does

- **Checks any Azure RBAC scope** (management group, subscription,
  resource group, resource), on demand or daily, and compares each check
  with the one before: who got or lost access, and who gave it.
- **Shows every place, every person or app and every grant in plain
  words:** what it allows, where, since when, standing or on request
  (PIM), with conditions (ABAC) explained.
- **Reads the Activity Log** to show which permissions are actually used,
  and keeps a feed of access changes.
- **Advice on every grant, monthly reviews** by a responsible person per
  place, a to-do list after each review, and an assessment report
  mapped to ISO/IEC 27001:2022 (print to PDF, CSV annex).
- **Optional Entra ID sign-in** with an admin group; signed-in users see
  only their places. **Optional AI wording** of the advice (Anthropic).
- **Only reads Azure:** a read-only service principal is enough.

### New since the last private version

- **Licence: Apache 2.0** (`LICENSE`, `NOTICE`); the Untitled UI
  components it includes stay under MIT.
- **Azure credentials live in the env files** (`ARM_*` in
  `.env.<env>`) or on the Settings page; `make whoami <env>` shows which
  identity is set. See [development.md](development.md#azure-credentials).
- **Images on Docker Hub** for linux/amd64 and linux/arm64
  (`gclntm/rbaclens-backend`, `gclntm/rbaclens-frontend`), published by
  the release workflow after a vulnerability scan. `compose.yaml` runs
  them on their own, without cloning: see
  [deployment.md](deployment.md#published-images).
- **CI:** `make check` runs on GitHub for every push and pull request,
  and again before a release publishes anything. Dependabot proposes
  weekly updates of the npm packages, base images and Actions.
- **A leak check for contributors** (`make public-check`, `make hooks`):
  see [development.md](development.md#keeping-private-data-out-of-the-repository).
  `make release` checks the commit email first and pushes `dev`, `main`
  and the tag atomically.
