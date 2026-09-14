# Healthcare App

Expo/React Native companion for Canadian FOI / Access to Information medical record requests.

## Modules

### Caregiver Digests (Sandwich Generation)

- `services/digestEngine.ts` — `compileDailyDigest()` / `compileWeeklyDigest()`
- `services/notificationScheduler.ts` — local pushes at 7:00 AM daily and 4:00 PM Sundays (`expo-notifications`)
- `app/digest/daily.tsx` / `app/digest/weekly.tsx` — deep-link dashboards
- `data/caregiverHousehold.ts` — demo household (Dad 78 Saskatoon, Leo 4 Regina, Self)

### 1-Page SBAR Summarizer

- `services/sbarEngine.ts` — `compileSBAR()` educational context summarizer (no diagnosis / no prescribing)
- `services/sbarTemplate.ts` / `services/sbarGenerator.ts` — one-page HTML → PDF via `expo-print`
- `app/patient/[id]/sbarExport.tsx` — visit reason, caregiver notes, preview, share PDF
- Digest **Export Visit SBAR** deep-links here with `appointmentId`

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
