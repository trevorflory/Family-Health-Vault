# Dogfood: your MySaskHealthRecord data (private)

Exercise the vault with **your own** [MySaskHealthRecord](https://www.ehealthsask.ca/MySaskHealthRecord) export (Saskatchewan) and family details.
Keep all PHI on-device. **Never commit** exports, screenshots, or PHNs.

This is the intended personal QA path: import **your** labs / visit history via FILE_IMPORT so digests, SBAR, Ask my vault, and Insights run against real portal-shaped data — not only sandbox Dad fixtures.

## Mini PC multi-device (home LAN)

1. On the mini PC, create a host token and a TLS cert (e.g. `mkcert <mini-lan-ip> localhost 127.0.0.1` so the mini PC's own browser can sync too; keep `*.pem` out of git):
   ```sh
   export VAULT_HOST_TOKEN=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
   export VAULT_HOST_TLS_CERT=./<mini-lan-ip>.pem VAULT_HOST_TLS_KEY=./<mini-lan-ip>-key.pem
   ```
   Then `npm run web:lan` (UI on `:43127`) and `npm run vault:lan` (pack API on `https://<mini-lan-ip>:43128`). Without a cert the host serves plain HTTP on `127.0.0.1` only; that single-PC mode needs `EXPO_PUBLIC_VAULT_HOST_URL=http://127.0.0.1:43128` when starting Metro.
2. Phone/laptop (same Wi‑Fi): trust the cert once (install the mkcert root CA, or open `https://<mini-lan-ip>:43128/health` and accept it), then pair by opening `http://<mini-lan-ip>:43127/#vaultToken=<VAULT_HOST_TOKEN>` once. The fragment never leaves the device; the token is kept in localStorage and stripped from the address bar.
3. Fill **Profile & visit identity** + **My Story** on one device; paired web clients auto-push/pull the vault pack every ~15s via `EXPO_PUBLIC_VAULT_HOST_URL` (default `https://<lan-ip>:43128`, or `https://127.0.0.1:43128` on the mini PC itself; plain `http://` is refused except on loopback). Pack also syncs MedicalEvents, FOI rows, agenda done marks, and today’s med-dose marks.
4. Manual pack fetch: `curl -H "Authorization: Bearer $VAULT_HOST_TOKEN" https://<mini-lan-ip>:43128/v1/pack` (writes `dogfood/vault-pack.json`, gitignored).
5. Ask my vault: run Ollama on the mini PC; set `EXPO_PUBLIC_OLLAMA_URL=http://<mini-lan-ip>:11434` before starting Metro. Context includes Visit Identity (masked card) + My Story + MedicalEvents.
6. Host hardening: `VAULT_HOST_TOKEN` (≥32 chars) is required and checked on every `/v1` request; LAN access requires TLS; private-LAN clients only (set `VAULT_HOST_ALLOW_PUBLIC=1` only if you must); optional `VAULT_PACK_KEY` (≥32 chars) for AES-256-GCM at rest. Never expose `:43128` to the public internet.
7. Optional debug (no PHI): open with `?vaultDebug=1` — shows host / last pull ok / applied counts only.

## Vault pack contract (refactor-friendly)

**Synced today (VaultPack V1 slices):** Visit Identity, My Story, profile overrides, med overrides, appointments, wearables, MedicalEvents, FOI requests, agenda-done (today), med-dose marks (today). Optional meta: `exportedByDeviceId`, `packRevision` (ignored by older clients).

**Optional pack slice:** visit goals export only when `EXPO_PUBLIC_VAULT_PACK_VISIT_GOALS=1`. Import always applies goals if present in a pack (older clients ignore the field).

**Device-local only (survive reload, not multi-device pack):** visit goals (default), wallet plan, patientProfiles. **Still not packed:** proxy grants / access log, care observations / delegate. Dogfood may change scope — seams in `services/vaultPackSlices.ts`.

**Storage note:** Web dogfood stores use `db/webLocalMap.ts` (localStorage → session fallback) + debounced host push. Native keeps SQLite. Conflict helpers in `services/vaultPackConflict.ts` are scaffolding only — import still overwrites by id until dogfood chooses a merge policy.

**Preflight:** `npm run dogfood:ready` (checks UI + vault host; prints LAN URLs; no PHI).

## FOI + document upload E2E checklist

Local-only PHI. Do not paste PHN/HIN into chat or commits.

1. **Visit Identity** — My Health → Profile (`/patient/pt-self-01/profile`): type a DOB or use the calendar, pick sex, confirm age fills in, turn on interpreter and pick a language. Health card stays masked. Save, then check the Home tile age.
2. **FOI wizard** — Care hub → FOI Record Request: confirm patient header shows Visit Identity name + masked PHN; jurisdiction defaults from health-card province; applicant contact prefilled from identity.
3. **Authority proof** — Step 3: attach drivers license / POA PDF via document picker; generate DRAFT PDF; save to device / share sheet.
4. **FOI status** — open FOI Status; draft appears with DISPATCHED only after explicit dispatch.
5. **Doc upload** — Care hub → Upload Document: paste or OCR a lab/Rx text (no cloud OCR); edit fields → Confirm; MedicalEvents inbox shows `CONFIRMED`.
6. **Portal path** — optional MySask FILE_IMPORT (below); FOI remains fallback when portal export is unavailable.
7. **Multi-device** — edit identity on phone; within ~15s laptop web session should hydrate the same name/story after vault host pull (both on same LAN pack host).

## Guardrails

- Put raw exports under `dogfood/` (gitignored).
- Do not paste PHN / HIN into chat, commits, or logs.
- Prefer a personal patient id (or Profile overrides on Myself) so sandbox Dad fixtures stay separate.

## Steps

1. **Export from MySaskHealthRecord** — lab text / PDF / FHIR JSON as available from the provincial portal.
2. Open the app → **My Health** → **Profile** (Visit Identity) + **My Story**, then **Labs, imaging, Rx via portal**.
3. Choose Saskatchewan / MySask playbook → **FILE_IMPORT**.
4. Confirm events in **MedicalEvents inbox**; edit prescriptions for family members.
5. Try **Ask my vault** and Symptom Checker (self = personal prep packet; others = 811 cue sheet).
6. Optional: **Share the story once** for SBAR + intro + My Story excerpt.
7. **Share with clinic** — Home → Share with clinic (`/clinicShare`): pick a person, type or paste an email (web) or scan a QR (phone), leave SBAR checked, add meds / surgeries / allergies / My Story if you want, then send. Web opens a share sheet or mail link and puts the address in the message. Educational notice stays on the screen.

## Competitive roadmap dogfood (fixtures first)

Before (or after) personal MySask import, exercise the shipping differentiators with **sandbox Dad** — no PHI required:

1. `npm run web` (or `web:lan` + `vault:lan` for multi-device).
2. Sandbox → **0d. Competitive roadmap dogfood** — arms trial, family tree, upload link, Montreal cipher smoke, Insights, SBAR.
3. Follow the checklist in `docs/PAID_QA_MATRIX.md` §E (trial, tree, upload drop, in-visit voice, digest alerts on phone).
4. Ollama for Ask my vault: `localhost:11434` on this machine, or `EXPO_PUBLIC_OLLAMA_URL=http://<mini-lan-ip>:11434` on the same private Wi‑Fi. Public cloud model URLs are refused.

## Related

- Clinic intake: `data/clinicIntakeCatalog.ts`
- Connector: `services/interop/skConnector.ts`
- Portal UI: `app/patient/[id]/portalSync.tsx`
- Paid / local QA matrix: `docs/PAID_QA_MATRIX.md`
