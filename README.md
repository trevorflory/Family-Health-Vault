# Healthcare App

Expo/React Native companion for Canadian FOI / Access to Information medical record requests.

## Modules

### QA Local Testing Sandbox

- `utils/mockSeeder.ts` — Dad (78) / Child (4) SQLite seed fixtures
- `utils/sandboxFlows.ts` — digest / SBAR / SK HIPA FOI / 811 one-click runners
- `services/sbarNote.ts` — Dad SBAR HTML + `expo-print` PDF
- `app/sandbox/index.tsx` — QA console for core loops

### Multi-Generational Proxy Access

- `types/proxyAccess.ts` / `data/proxyGrants.ts` — roles, permissions, demo household grants
- `services/proxyAccessEngine.ts` — grant/revoke, permission checks, immutable access log, age-out hand-off
- `app/patient/[id]/proxyAccess.tsx` — manage proxies, invite sibling, age-out, link to Emergency Pass

### Emergency Offline Pass

- `services/emergencyPass.ts` — `generateEmergencyQR()` + wallet-card PDF HTML/`expo-print`
- `services/emergencyCrypto.ts` — AES-256-GCM encrypt/decrypt
- `data/emergencyProfiles.ts` — allergies / meds / contacts for offline export
- `app/patient/[id]/emergencyPass.tsx` — high-contrast QR + printable wallet card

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

- `services/digestEngine.ts` — `compileDailyDigest()` / `compileWeeklyDigest()`
- `services/notificationScheduler.ts` — local pushes at 7:00 AM daily and 4:00 PM Sundays (`expo-notifications`)
- `app/digest/daily.tsx` / `app/digest/weekly.tsx` — deep-link dashboards
- `data/caregiverHousehold.ts` — demo household (Dad 78 Saskatoon, Leo 4 Regina, Self)

### 1-Page SBAR Summarizer

- `services/sbarEngine.ts` — async `compileSBAR()` educational context summarizer; folds MedicalEvents via `summarizeMedicalEvents` (no diagnosis / no prescribing)
- `services/sbarTemplate.ts` / `services/sbarGenerator.ts` — one-page HTML → PDF via `expo-print`
- `app/patient/[id]/sbarExport.tsx` — visit reason, caregiver notes, vault-source list, preview, share PDF
- Digest **Export Visit SBAR** deep-links here with `appointmentId`
- Sandbox seed includes Dad SHA lab OCR + visit debrief MedicalEvents for SBAR demos

### 811 Call Assistant

- `services/triage811Engine.ts` — `generate811Script()` contextual summarizer (no diagnosis / no prescribing)
- `app/patient/[id]/call811Prep.tsx` — symptom checklist, teleprompter script, `tel:811` call button
- `data/patientVault.ts` — multi-generational demo vault profiles

### FOI / Access to Information

- `services/foiGenerator.ts` — `generateFOIPDF()` via `expo-print` with provincial legal templates (ON PHIPA, SK HIPA, AB HIA, BC FIPPA/PIPA)
- `app/patient/[id]/foiWizard.tsx` — 4-step wizard (jurisdiction/facility → scope → authority proof → preview/actions)
- `db/foiRequests.ts` — local SQLite `FOIRequests` table with `DRAFT` / `DISPATCHED` status

See `PRD.md` and `.cursorrules` for product rules.

## Run

```bash
npm install
npm start          # Expo dev server
npm run web        # Web on port 43127
npm test           # Unit / smoke tests
npm run typecheck
```

Open a demo patient from the home screen, then **Start FOI / Access Request**.

## Note

`PRD.md`, `.cursorrules`, and `types/foiPayload.ts` were seeded in this empty repo as the FOI source of truth because they were not present at scaffold time.
