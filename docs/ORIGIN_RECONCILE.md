# Origin → GitHub reconcile (Family Health Vault)

**Canonical product branch:** GitHub `main` on
[trevorflory/Family-Health-Vault](https://github.com/trevorflory/Family-Health-Vault).

**Ignore for product work:** Cursor Origin remote
`https://origin.cursor.com/git/tflo/family-health-vault.git/` and any local
clone that only tracks it.

This note exists so Devin (or any new agent) does **not** treat Origin as a
second source of truth or try to force-push Origin `main` over GitHub `main`.

## What happened

Origin (`tflo/family-health-vault`) and GitHub (`trevorflory/Family-Health-Vault`)
were **unrelated git histories** (no common ancestor). GitHub was imported from
a Cloud Agent snapshot and then advanced with FILE_IMPORT, Visit Kit, family
feed, care observations, quality gates, etc. Origin kept an 18-commit lineage
with the early FOI / SBAR / proxy / digest / sandbox loops.

On 2026-12-03 every Origin branch tip was **mirrored onto GitHub** (history
preserved as refs, GitHub `main` not overwritten):

| GitHub branch (archive / mirror) | Tip | Role |
| --- | --- | --- |
| `origin-mirror/main` | `952a1f7` | Exact Origin `main` tip |
| `cursor/foi-request-module-0174` | `ee75826` | Origin feature branch |
| `cursor/local-run-docs-a310` | `952a1f7` | Origin feature branch (= Origin main tip) |
| `cursor/proxy-access-a310` | `db06e06` | Origin feature branch |
| `cursor/sbar-medical-events-a310` | `6563c62` | Origin feature branch |
| `cursor/sbar-summarizer-a310` | `206274b` | Origin feature branch |

## Content reconcile result

A path-level and module-level compare of Origin tip (`origin-mirror/main`) vs
GitHub `main` (`e353697` at reconcile time) found:

1. **Origin-only path:** `services/sbarNote.ts` only.
2. That file is the **legacy** Dad SBAR HTML/PDF helper. GitHub intentionally
   replaced it with `services/sbarEngine.ts` + `services/sbarTemplate.ts` +
   `services/sbarGenerator.ts`. Tests on GitHub already state the sandbox path
   must not rely on the legacy `sbarNote` module.
3. **GitHub is a functional superset** for every Origin module map entry
   (FOI, SBAR, proxy age-out, digests, 811, OCR, voice debrief, emergency pass,
   sandbox runners, web `db/*.web.ts` session stubs). GitHub also adds
   provincial FILE_IMPORT connectors, Visit Kit / lab trends, family feed,
   care observations, shared packages, and optional `server/`.
4. **No Origin-unique app routes, package scripts, or dependencies** were
   missing from GitHub `main`. Replaying Origin trees onto GitHub would
   **regress** product code (delete ~165 GitHub-only paths / shrink sandbox
   runners).

**Conclusion:** no feature cherry-pick onto `main` is required. Reconcile is
complete by (a) keeping Origin tips as GitHub archive branches and
(b) treating GitHub `main` as the only line to develop on. Do **not** merge
`origin-mirror/main` into `main` as a history merge; it has no merge-base and
would thrash the tree.

## Feature map (Origin intent → GitHub `main`)

| Origin capability | Use on GitHub `main` |
| --- | --- |
| Legacy `services/sbarNote.ts` | `sbarEngine.compileSBAR` + `sbarTemplate` / `sbarGenerator`; UI `app/patient/[id]/sbarExport.tsx` |
| FOI wizard / PDF | `services/foiGenerator.ts`, `app/patient/[id]/foiWizard.tsx`, `foiStatus.tsx` |
| Proxy age-out | `services/proxyAccessEngine.ts` + `db/proxyAccess(.web).ts` |
| Digests / notifications | `services/digestEngine.ts`, `notificationScheduler.ts`, `app/digest/*` |
| 811 prep | `services/triage811Engine.ts`, `app/patient/[id]/call811Prep.tsx` |
| OCR / voice debrief | `services/ocrParser.ts`, `audioDebrief.ts`, upload/voice routes |
| Emergency pass | `services/emergencyPass.ts` / `emergencyCrypto.ts` |
| QA sandbox | `utils/sandboxFlows.ts`, `app/sandbox/*` (expanded runners on GitHub) |
| Web session DB stubs | `db/*.web.ts`, `db/webSessionMap.ts` |
| Local-run docs | Root `README.md` (GitHub canonical clone + troubleshooting) |

## Instructions for Devin

1. Clone **only** `https://github.com/trevorflory/Family-Health-Vault.git`.
2. Work from `main` (or a branch cut from `main`).
3. Treat `origin-mirror/*` and the Origin-era `cursor/*` mirror branches above
   as **read-only archaeology** if you need to read an old tip; do not open
   product PRs from them.
4. Ignore Origin remotes in Cursor/Grok Build environments.

## Re-verified 2026-12-09 (America/Regina)

Fresh Project → GitHub sync re-checked Origin vs GitHub tips:

| Ref | Tip | Result |
| --- | --- | --- |
| Origin `main` | `952a1f7` | Unchanged; still equals `origin-mirror/main` on GitHub |
| GitHub `main` | `d111cf1` | Still no common ancestor with Origin; includes this reconcile note via #21 |
| Origin-only path vs GitHub `main` | `services/sbarNote.ts` only | Unchanged (GitHub-only path count now 166) |
| Origin feature branch tips | all five `cursor/*` mirrors above | Still present on GitHub at the same SHAs |

**No new Origin-unique product content** appeared since the 2026-12-03 reconcile. No cherry-pick or history-merge is required. GitHub-native branches such as `cursor/full-app-review-a310` are unrelated to Origin archaeology — cut product work from GitHub `main`, not from those either unless you intentionally resume that GitHub-side WIP.
