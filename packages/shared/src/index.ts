export { DomainError, isDomainError } from './DomainError';
export type { DomainErrorCode } from './DomainError';

export { stripPhi, hashUserId } from './privacy/stripPhi';

export {
  MONTREAL_REGION,
  LEGACY_REGIONS,
  assertMontrealResidency,
  isAllowedCloudRegion,
} from './residency';
export type { AllowedCloudRegion } from './residency';

export {
  platformsForPlan,
  featuresForPlan,
  assertWalletFeature,
  assertPlatform,
  isPaidWalletPlan,
  priceForInterval,
  trialEndsAtISO,
  isTrialActive,
  WALLET_PRO_PLATFORMS,
  PHONE_VIEWPORTS_2022,
  WALLET_PRO_MONTHLY_PRICE_CAD,
  WALLET_PRO_ANNUAL_PRICE_CAD,
  WALLET_PRO_TRIAL_DAYS,
  DEMO_WALLET_PRO_ENTITLEMENT,
} from './entitlements';
export type {
  WalletPlan,
  WalletBillingInterval,
  ClientPlatform,
  WalletFeature,
} from './entitlements';

export {
  MedicationRecordSchema,
  type MedicationRecord,
} from './schemas/medicationRecord';
export {
  AppointmentRecordSchema,
  type AppointmentRecord,
} from './schemas/appointmentRecord';
export { VitalRecordSchema, type VitalRecord } from './schemas/vitalRecord';
export { POAScopeSchema, type POAScope } from './schemas/poaScope';
export {
  EhrVendorSchema,
  EhrIngestEnvelopeSchema,
  type EhrVendor,
  type EhrIngestEnvelope,
} from './schemas/ehrIngestEnvelope';

export {
  logStructured,
  resetPhiSafeLogSink,
  getPhiSafeLogBuffer,
  setPhiSafeLogSink,
  type StructuredLogEvent,
} from './privacy/phiSafeLogger';

export {
  ConsentKindSchema,
  type ConsentKind,
  type ConsentRecord,
  assertConsentGranted,
} from './consent';
