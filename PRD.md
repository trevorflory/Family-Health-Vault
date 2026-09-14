# Healthcare App — Product Requirements (FOI Module)

## Overview

This Expo/React Native healthcare companion helps patients and authorized proxies request complete medical records from Canadian health authorities via Freedom of Information (FOI) / Access to Information pathways under provincial health privacy statutes.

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
