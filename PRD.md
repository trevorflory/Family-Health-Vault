# Healthcare App — Product Requirements

## Overview

This Expo/React Native healthcare companion helps adult sandwich-generation caregivers manage Canadian health-record workflows: morning/weekly digests across dependants, one-page physician-ready SBAR visit summaries, Freedom of Information (FOI) / Access to Information requests, and contextual prep for provincial nurse triage lines (Health811 ON, 811 SK, and peers).

## Module: 1-Page Physician-Ready SBAR Summarizer

### Regulatory Guardrail (Health Canada SaMD Safeguard)

- This service **MUST NOT** provide an automated diagnostic verdict or auto-prescribe treatments.
- Sole purpose: **Educational Context Summarizer** that turns vault history + caregiver notes into a strict one-page SBAR for a 10-minute physician visit.
- **Assessment** is caregiver observations / concerns only — never a clinical verdict or differential.
- **Recommendation** is talking points and documents to bring — never a treatment plan.
- UI and engine output must include an explicit non-diagnostic notice.

### Goals

- Compile Situation / Background / Assessment / Recommendation from patient vault + optional appointment + caregiver debrief text (Whisper stand-in).
- Export a printable one-page PDF via `expo-print` and share via `expo-sharing`.
- Wire digest **Export Visit SBAR** and patient-home CTAs to `app/patient/[id]/sbarExport.tsx`.

### Non-goals (this slice)

- On-device Whisper / OCR ingestion, SBAR SQLite history, proxy sharing, or cloud backup.

## Module: 811 Call Assistant (Contextual Summarizer)

### Regulatory Guardrail (Health Canada SaMD Safeguard)

- This service **MUST NOT** provide an automated diagnostic verdict or auto-prescribe treatments.
- Sole purpose: **Contextual Summarizer** and **Caregiver Script Assistant** for flustered caregivers during a nurse triage call.
- UI and engine output must include an explicit non-diagnostic notice.

### Goals

- Synthesize patient vault history (age, sex, chronic conditions, active medications, recent events) with caregiver-selected acute symptoms.
- Produce a ~30-second verbatim spoken intro script, historical context markers, and exactly three questions for the 811 nurse.
- Offer a high-stress teleprompter UI with one-touch `tel:811` calling via `expo-linking`.

### Non-goals

- Acuity scoring, differential diagnosis, medication dosing advice, or disposition decisions.

## Module: Caregiver Digests (Sandwich Generation)

### Goals

- Compile a **Daily Morning Digest** across Aging Parents, Children, and Self: meds due today, appointments within 72 hours (with preparation alerts such as SBAR print reminders), and overdue tasks (FOI pending > 30 days, missing lab uploads).
- Compile a **Weekly Sunday Overview**: 7-day vital trends, medication adherence rates, and upcoming week schedule.
- Schedule local notifications via `expo-notifications`: daily at **07:00**, weekly Sundays at **16:00**, deep-linking to `app/digest/daily` and `app/digest/weekly`.

### UI

- `app/digest/daily.tsx` — section cards per dependant with quick actions: Mark Meds Given, Export Visit SBAR, Review FOI Status.
- `app/digest/weekly.tsx` — trend and schedule overview for Sunday planning.

## Module: Automated FOI / Access to Information Requests

### Goals

- Generate jurisdiction-correct FOI request PDFs for Ontario, Saskatchewan, Alberta, and British Columbia.
- Guide users through a four-step wizard: jurisdiction/facility → scope → proof of authority → preview & dispatch.
- Persist request drafts and dispatched records locally (SQLite) with status `DRAFT` or `DISPATCHED`.

### Jurisdictions & Governing Acts

| Province | Act | Notes |
|----------|-----|-------|
| Ontario (ON) | PHIPA — Personal Health Information Protection Act | Custodian access requests |
| Saskatchewan (SK) | HIPA — Health Information Protection Act | Trustee access requests |
| Alberta (AB) | HIA — Health Information Act | Custodian access requests |
| British Columbia (BC) | FIPPA / PIPA | Public body (FIPPA) or private (PIPA) pathways |

### Record Scope Options

- Full historical chart
- DICOM medical imaging CDs
- Specialist consult notes
- Lab reports / lab history

### Persistence

Table: `FOIRequests`

| Column | Type | Notes |
|--------|------|-------|
| id | TEXT PK | UUID |
| patientId | TEXT | Route patient id |
| jurisdiction | TEXT | ON \| SK \| AB \| BC |
| facilityId | TEXT | Health authority template id |
| payloadJson | TEXT | Serialized `FOIRequestPayload` |
| pdfUri | TEXT | expo-print output URI/base64 |
| status | TEXT | `DRAFT` \| `DISPATCHED` |
| createdAt | TEXT | ISO-8601 |
| updatedAt | TEXT | ISO-8601 |

On generate → save/update as `DRAFT`. On dispatch → set `DISPATCHED`.

### Security defaults

- PHN/HIN values are treated as sensitive; UI and PDF show masked forms (`encryptedPhn` field) unless the user explicitly expands.
- Proof-of-authority attachments are stored as local URIs only (no cloud upload in v1).

### Non-goals (v1)

- Real fax gateway integration
- Remote EHR APIs
- Multi-user cloud sync
- Authentication / accounts
