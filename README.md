# Family Health Vault

Expo/React Native companion for Canadian sandwich-generation caregivers: FOI requests, 1-page SBAR visit summaries, Visit Kit + lab trends, 811 prep, digests, OCR / voice debriefs, emergency pass, proxy access, and provincial FILE_IMPORT connectors.

**Canonical repo:** [trevorflory/Family-Health-Vault](https://github.com/trevorflory/Family-Health-Vault)  
**Local Windows path (recommended):** `D:\dev\family_health_vault` (clone/open via WSL or Git for Windows)

## Prerequisites

- **Node.js 20+** (22 LTS is fine) and npm
- GitHub access to the private repo (PAT or `gh auth login`)

## Clone

```bash
git clone https://github.com/trevorflory/Family-Health-Vault.git
cd Family-Health-Vault
# or, if you already use D:\dev\family_health_vault:
#   cd /mnt/d/dev/family_health_vault && git fetch origin && git checkout main && git pull
npm install
npm run web
```

## Run locally (web — recommended)

```bash
npm install
npm run web
```

Open **[http://127.0.0.1:43127](http://127.0.0.1:43127)** in your browser.

### Review on laptop / phone (same Wi‑Fi as this PC)

```bash
npm run web
```

`scripts/start-web-lan.js` sets `REACT_NATIVE_PACKAGER_HOSTNAME` to this PC’s
**Wi‑Fi** IPv4 (not the WSL `172.29.x` address).

| Surface | URL |
| --- | --- |
| This PC | http://127.0.0.1:43127/qa-links |
| Laptop / phone browser | http://\<wifi-ip\>:43127/qa-links |
| Expo Go | exp://\<wifi-ip\>:43127 |

**If you run Metro inside WSL**, also once as Admin on Windows:

```powershell
powershell -ExecutionPolicy Bypass -File scripts\wsl-portproxy-43127.ps1
powershell -ExecutionPolicy Bypass -File scripts\open-lan-firewall.ps1
```

The `libnspr4.so` / React Native DevTools message in WSL is optional noise — web
still starts. To silence: `sudo apt install -y libnspr4`.

Other scripts:

```bash
npm start          # Expo (QR for Expo Go); press `w` for web
npm run start:lan  # Expo Go over LAN
npm test           # Unit / smoke tests
npm run typecheck
npm run web:clear  # Web with Metro cache cleared (use if UI looks stale)
```

Web uses `sessionStorage`-backed DB stubs (`db/*.web.ts`) so Sandbox seed survives navigation. Native iOS/Android use SQLite via `expo-sqlite`.

The optional `server/` package is a separate Node/Drizzle backend (ingestion / family-feed experiments) and is not required for the Expo caregiver loops.

## Manual test: MedicalEvents → SBAR / Visit Kit

1. Home → **QA Sandbox** (or open `/sandbox`).
2. Tap **Seed local SQLite profiles** — confirm success mentions `me_seed_sha_lab_dad` and `me_seed_visit_debrief_dad`.
3. Open **Robert / Dad** → **Lab trends / Visit Prep Insights** and/or **Export Visit SBAR**.
4. Visit reason e.g. `Nephrology follow-up — review kidney labs` → **Generate 1-page SBAR** (or **Export visit kit (SBAR + labs)**).
5. Expect vault sources / sparklines from prior + current SHA labs, and the Educational Context Summarizer notice.

## Manual test: Digest vault truthfulness

1. Open **Daily Morning Digest** (`/digest/daily`).
2. Confirm Dad shows fixture FOI + missing lab until vault data exists.
3. Seed sandbox (lab event) → reload digest → Dad’s **MISSING_LAB_UPLOAD** should clear.
4. Save an FOI **DRAFT** for Dad via wizard → after 30+ days (or inject aged `createdAt` in tests) digest lists live FOI overdue; **Review FOI Status** opens `/patient/pt-7801/foiStatus`.
5. Tap **Mark Meds Given** → checkmarks persist after reload; weekly adherence can rise.

## Manual test: Emergency Pass

1. Home → **QA Sandbox** → **6. Dad Emergency Pass**.
2. Confirm result shows allergies (Penicillin), `EPv1.` token prefix, and a wallet-card PDF URI.
3. Open **Emergency QR screen** (`/patient/pt-7801/emergencyPass`) — high-contrast QR is ciphertext-only.
4. From Leo proxy access, **Open Emergency QR Pass** should load Leo’s pediatric profile (`pt-leo-04`).

## Modules (map)

### QA Local Testing Sandbox

- `utils/mockSeeder.ts` — Dad (78) / Child (4) SQLite seed fixtures + MedicalEvents for SBAR
- `utils/sandboxFlows.ts` — digest / compileSBAR / SK HIPA FOI / 811 / dogfood one-click runners
- `app/sandbox/index.tsx` — QA console for core loops

### Multi-Generational Proxy Access

- `types/proxyAccess.ts` / `data/proxyGrants.ts` — roles, permissions, demo household grants
- `db/proxyAccess.ts` (+ `.web.ts`) — persisted `ProxyGrants` + append-only `ProxyAccessLog`
- `services/proxyAccessEngine.ts` — async grant/revoke, permission checks, age-out hand-off
- `app/patient/[id]/proxyAccess.tsx` — manage proxies, invite sibling, age-out, link to Emergency Pass
- Sandbox: `runLeoAgeOutSandbox()` force hand-off for Leo

### Emergency Offline Pass

- `services/emergencyPass.ts` — `generateEmergencyQR()` + wallet-card PDF HTML/`expo-print`
- `services/emergencyCrypto.ts` — AES-256-GCM encrypt/decrypt
- `data/emergencyProfiles.ts` — allergies / meds / contacts for offline export (includes `pt-leo-04`)
- `app/patient/[id]/emergencyPass.tsx` — high-contrast QR + printable wallet card
- Sandbox: `runDadEmergencyPassSandbox()` QR + wallet PDF

### Local LLM Bridge (Simulator)

- `services/localAIClient.ts` — Ollama client + SaMD system prompt + offline fallback
- `data/mockHealthRecords.ts` — mock Dad health-record context for sandbox prompts
- `app/sandbox/aiTest.tsx` — ask questions against local Ollama / fallback

### Local OCR Document Ingestion

- `types/db.ts` — `MedicalEvents` schema / row types
- `services/ocrParser.ts` — tesseract.js OCR + lab/Rx regex parsers + SQLite save
- `db/medicalEvents.ts` / `db/client.ts` — local persistence
- `app/patient/[id]/uploadDoc.tsx` — camera/library capture, OCR spinner, verification UI

### Post-Visit Voice Debrief

- `services/audioDebrief.ts` — `expo-av` recording + local Whisper/mock transcription + MedicalEvents save
- `services/visitDebriefExtract.ts` — discussion / dosage / action-item extraction
- `app/patient/[id]/voiceDebrief.tsx` — large record button, timer, waveform, editable review

### Caregiver Digests (Sandwich Generation)

- `services/digestEngine.ts` — `compileDailyDigest()` / `compileWeeklyDigest()` with live FOI / MedicalEvents / med-dose loaders
- `services/digestOverdue.ts` — pure overdue merge (DRAFT FOI >30d; labs clear missing-upload fixtures)
- `db/medDoses.ts` — Mark Meds Given persistence
- `app/patient/[id]/foiStatus.tsx` — vault-backed FOI status list (digest CTA target)
- `services/notificationScheduler.ts` — local pushes at 7:00 AM daily and 4:00 PM Sundays (`expo-notifications`); tap / cold-start routing via `subscribeDigestNotificationRouting`
- `hooks/useDigestNotificationRouting.ts` — wired from root `_layout` to open `/digest/daily` or `/digest/weekly`
- `app/digest/daily.tsx` / `app/digest/weekly.tsx` — deep-link dashboards
- `data/caregiverHousehold.ts` — demo household (Dad 78 Saskatoon, Leo 4 Regina, Self)

### Care observations & shift handover (foundation)

- Local-first aide logging + care-home text ingest + FHIR R4 export — not a production portal or cloud sync
- `types/careObservation.ts` / `data/careLoinc.ts` — FHIR-aligned observations, handovers, delegate grants, impact events
- `services/careHomeLogParser.ts` — pure care-home daily log text → CareObservations (BP = two LOINC Observations)
- `services/delegateAccess.ts` / `services/privacyGuard.ts` — least-privilege aide tokens (≠ family ProxyGrant)
- `services/shiftHandover.ts` — 30s Shift Handover Log → Daily Digest loader
- `services/interop/fhirExport.ts` — Bundle export adapter (no provincial write-back)
- `services/careImpact.ts` — SaMD-safe coordination impact counters
- `services/sync/vaultSyncContract.ts` — E2EE CA-region sync stub (no network I/O)
- `app/delegate/[token].tsx` / `app/delegate/log.tsx` — scoped aide UI
- Clinician / ER pilot artifact remains **1-page SBAR + Emergency Pass**

### Lab Trends + Visit Kit

- `services/biomarkerTrends.ts` — `compileBiomarkerTrends` / `formatBiomarkerSummaryLines`
- `app/patient/[id]/insights.tsx` — Visit Prep Insights with sparklines
- `services/visitKitTemplate.ts` / `visitKitGenerator.ts` — SBAR + labs Visit Kit PDF
- SBAR screen: **Export visit kit (SBAR + labs)**; seed includes prior + current Dad labs

### 1-Page SBAR Summarizer

- `services/sbarEngine.ts` — async `compileSBAR()` educational context summarizer; folds MedicalEvents via `summarizeMedicalEvents` (no diagnosis / no prescribing)
- `services/sbarTemplate.ts` / `services/sbarGenerator.ts` — one-page HTML → PDF via `expo-print`
- `app/patient/[id]/sbarExport.tsx` — visit reason, caregiver notes, vault-source list, preview, share PDF
- Digest **Export Visit SBAR** deep-links here with `appointmentId`
- Sandbox seed includes Dad SHA lab OCR + visit debrief MedicalEvents for SBAR demos

### 811 Call Assistant

- `services/triage811Engine.ts` — `generate811Script()` dispatcher cue sheet (nurse asks → vault answers; no diagnosis / no prescribing)
- `app/patient/[id]/call811Prep.tsx` — symptom checklist, dispatcher Q&A teleprompter, `tel:811` call button
- `data/patientVault.ts` — multi-generational demo vault profiles

### FOI / Access to Information

- `services/foiGenerator.ts` — `generateFOIPDF()` via `expo-print` with legal templates for all 13 Canadian jurisdictions
- `data/foiJurisdictions.ts` — province/territory picker catalog + act short names
- `data/healthAuthorities.ts` — facility address templates (≥1 per jurisdiction)
- `app/patient/[id]/foiWizard.tsx` — 4-step wizard (jurisdiction/facility → scope → authority proof → preview/actions)
- `db/foiRequests.ts` — local SQLite `FOIRequests` table with `DRAFT` / `DISPATCHED` status

See `PRD.md` and `.cursorrules` for product rules.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| Auth / clone fails | `gh auth login` or a classic PAT with `repo` scope; confirm access to `trevorflory/Family-Health-Vault`. |
| Local tree looks old | `git fetch origin && git checkout main && git reset --hard origin/main` (only if you have no local-only commits). |
| Port in use | `npx expo start --web --port 43128` (or free 43127). |
| Stale UI after pull | `npm run web:clear` |
| SBAR says no MedicalEvents | Seed Sandbox first in the **same browser tab**; web store is per-tab `sessionStorage`. |
| `expo-sqlite` / WASM errors on web | Ensure you are on current `main` (web stubs under `db/*.web.ts`). |
| Only Agent Store docs visible | That sync is notes/media — clone the git repo for `app/`, `services/`, etc. |

**Note:** Older Cursor Origin clones (`tflo/family-health-vault`) are obsolete for product work — use GitHub `main`. See [`docs/ORIGIN_RECONCILE.md`](docs/ORIGIN_RECONCILE.md) for the Origin↔GitHub inventory (archive branches, legacy `sbarNote` → current SBAR stack, and Devin instructions). Origin remotes can be ignored after that reconcile.
