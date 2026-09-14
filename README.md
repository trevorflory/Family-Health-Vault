# Healthcare App

Expo/React Native companion for Canadian FOI / Access to Information medical record requests.

## FOI module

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
