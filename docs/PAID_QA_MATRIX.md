# Local Full-Test + Paid QA matrix

Exercise **all** family-side paths on-device before GCP / Stripe / live EHR marketplace.

## Start the app first

URLs only resolve while Metro web is running on **this** machine:

```bash
npm run web
```

| Surface | URL |
| --- | --- |
| This PC | [http://127.0.0.1:43127/qa-links](http://127.0.0.1:43127/qa-links) |
| Laptop / phone browser (same Wi‑Fi) | `http://<this-pc-wifi-ip>:43127/qa-links` |
| Expo Go (native) | `npm run start:lan` → scan QR (same Expo account) |

One-time Windows firewall (Admin): `scripts/open-lan-firewall.ps1`

In-app board (tap Links — preferred): `/qa-links`  
Also: Home → Developer → **QA links**, or Sandbox → **QA links board**.

## Personal MySaskHealthRecord dogfood (private)

See [DOGFOOD_MYSASK.md](./DOGFOOD_MYSASK.md). Import **your own** MySaskHealthRecord export via Portal Sync FILE_IMPORT into Myself (or a personal patient id). Put exports in `dogfood/` (gitignored) — never commit PHI.

## Targets

1. **Phone** — `npm start` → Expo Go QR (or `npm run android` / `ios`)
2. **Desktop web** — `npm run web` → open [http://localhost:43127](http://localhost:43127)
3. **Phone frame** — wide desktop is full-width; force QA chrome with `?phoneFrame=1` (390×844). Also check **430×932** via DevTools device mode

## Clickable QA URLs (desktop web)

| Route | URL |
| --- | --- |
| QA links board | [http://localhost:43127/qa-links](http://localhost:43127/qa-links) |
| Home | [http://localhost:43127/](http://localhost:43127/) |
| QA Sandbox | [http://localhost:43127/sandbox](http://localhost:43127/sandbox) |
| EHR ingest simulator | [http://localhost:43127/sandbox/ehrSimulator](http://localhost:43127/sandbox/ehrSimulator) |
| Local LLM sandbox | [http://localhost:43127/sandbox/aiTest](http://localhost:43127/sandbox/aiTest) |
| My Family | [http://localhost:43127/family](http://localhost:43127/family) |
| Family feed (→ res-1) | [http://localhost:43127/family-feed](http://localhost:43127/family-feed) |
| Family feed · Dad LTC | [http://localhost:43127/family-feed/res-1](http://localhost:43127/family-feed/res-1) |
| WALLET_PRO upgrade | [http://localhost:43127/family-feed/upgrade](http://localhost:43127/family-feed/upgrade) |
| Daily digest | [http://localhost:43127/digest/daily](http://localhost:43127/digest/daily) |
| Weekly digest | [http://localhost:43127/digest/weekly](http://localhost:43127/digest/weekly) |
| Dad care hub | [http://localhost:43127/patient/pt-7801](http://localhost:43127/patient/pt-7801) |
| Dad · Profile | [http://localhost:43127/patient/pt-7801/profile](http://localhost:43127/patient/pt-7801/profile) |
| Dad · Appointments | [http://localhost:43127/patient/pt-7801/appointments](http://localhost:43127/patient/pt-7801/appointments) |
| Dad · Vitals | [http://localhost:43127/patient/pt-7801/vitals](http://localhost:43127/patient/pt-7801/vitals) |
| Dad · Events inbox | [http://localhost:43127/patient/pt-7801/events](http://localhost:43127/patient/pt-7801/events) |
| Dad · FOI | [http://localhost:43127/patient/pt-7801/foiWizard](http://localhost:43127/patient/pt-7801/foiWizard) |
| Dad · SBAR | [http://localhost:43127/patient/pt-7801/sbarExport](http://localhost:43127/patient/pt-7801/sbarExport) |
| Dad · 811 | [http://localhost:43127/patient/pt-7801/call811Prep](http://localhost:43127/patient/pt-7801/call811Prep) |

If a link fails with connection refused, restart `npm run web` — the port must be listening.

## A. Automated smoke

1. Sandbox → **Run full local path** (seed → appt/vital/profile → EHR simulator → digest/SBAR + WALLET_PRO)
2. Or jest: `ltcEhrIngestion`, `ltcVaultBridge`, `sharedGuardrails`, `effectiveVault`

## B. Manual wallet CRUD

1. Open Dad care hub → **Profile (local)** — save name/conditions/allergies
2. **Prescriptions** — edit meds → Daily digest reflects overrides
3. **Medical Appointments** — add/edit/delete → appears in digest ≤72h when dated soon
4. **Vitals (local)** — add BP → Insights / MedicalEvents
5. **MedicalEvents inbox** — confirm / reject / edit raw text

## C. EHR simulator (QA only — not staff charting)

1. Sandbox → **EHR ingest simulator**
2. Preset **Primary POA clinical** → family feed clinical
3. Preset **Secondary schedule-only** → schedule without meds
4. Preset **Unsubscribe** → feed denies Primary
5. Custom med / vital inject → vault bridge

## D. WALLET_PRO (no Stripe)

1. [http://localhost:43127/family-feed/upgrade](http://localhost:43127/family-feed/upgrade) → Enable sandbox PRO (persists on web reload)
2. FOI / SBAR reachable; disable PRO → upgrade gate returns
3. Repeat on phone + desktop + 390×844 / 430×932

## Explicitly deferred

- Real Postgres / Montreal cloud storage (in-process E2EE driver exists for dogfood)
- Stripe (sandbox trial / monthly / annual toggles on upgrade screen)
- Live PointClickCare marketplace OAuth
- **HealthQ** (urgent/emergent availability) — standalone product, not this vault
- Nurse med-pass / staff charting / FIDO2 facility tooling

## Multi-device web

- Wide desktop web uses full-width layout (no phone chrome). Force QA frame with `?phoneFrame=1`.
- Phone and laptop still do not share one vault until Montreal ciphertext sync is wired to real storage; local driver accepts envelopes only.

## E. Competitive roadmap dogfood (no PHI)

One-click prep: Sandbox → **0d. Competitive roadmap dogfood** (or Jest below).

| Step | Where | Expect |
| --- | --- | --- |
| 1. Trial | `/family-feed/upgrade` | Start 14-day trial → FOI/SBAR unlock; monthly/annual toggles work |
| 2. Family tree | `/patient/pt-7801/familyTree` | Relatives + visit-prep cues (Ask the clinician…) |
| 3. Insights flags | `/patient/pt-7801/insights` | Typical band + out-of-range / direction after seed labs |
| 4. Upload drop | Proxy → **Issue lab drop link** → `/upload/…` | Paste lab text; success without app install |
| 5. In-visit voice | `/patient/pt-7801/voiceDebrief?mode=during` | During-visit copy; review before confirm |
| 6. Digest alerts | `/digest/daily` on **phone** | Enable 07:00 + Sunday alerts (web shows phone-only note) |
| 7. Full-width web | Desktop ≥768px | No phone chrome; `?phoneFrame=1` restores QA frame |
| 8. Local LLM | `/sandbox/aiTest` | Loopback or private LAN Ollama only — not public cloud APIs |

Automated: `npx jest __tests__/walletTrial.test.ts __tests__/familyTree.test.ts __tests__/caregiverUploadLink.test.ts __tests__/vaultSyncDriver.test.ts __tests__/digestNotificationConsent.test.ts --no-coverage`

Preflight LAN: `npm run dogfood:ready` (UI + vault host).
