# Healthcare App — Product Requirements

## Overview

This Expo/React Native healthcare companion helps patients and authorized caregivers manage Canadian health-record workflows: Freedom of Information (FOI) / Access to Information requests, and contextual prep for provincial nurse triage lines (Health811 ON, 811 SK, and peers).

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

## Module: Automated FOI / Access to Information Requests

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
