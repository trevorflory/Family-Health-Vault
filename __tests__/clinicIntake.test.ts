import {
  CORE_INTAKE_FIELDS,
  documentsForSpecialty,
  getSpecialtyPack,
  inferSpecialtyFromText,
  requiredVisitPacketFieldIds,
} from '../data/clinicIntakeCatalog';
import { maskHealthCard } from '../types/clinicIntake';
import { buildVisitPacketSummary } from '../utils/visitPacket';
import { buildPersonalPrepPacket } from '../services/personalSymptomPrep';
import type { PatientVaultProfile } from '../types/triage811';

describe('clinicIntakeCatalog', () => {
  it('has required visit-packet fields and specialty docs', () => {
    expect(requiredVisitPacketFieldIds().length).toBeGreaterThan(5);
    expect(CORE_INTAKE_FIELDS.some((f) => f.id === 'healthCardNumber')).toBe(
      true,
    );
    const cardio = getSpecialtyPack('cardiology');
    expect(cardio.documentsToBring.some((d) => /ECG|echo/i.test(d))).toBe(
      true,
    );
    expect(documentsForSpecialty('preop_anesthesia').length).toBeGreaterThan(3);
  });

  it('masks health cards', () => {
    expect(maskHealthCard('123456789')).toBe('••••6789');
    expect(maskHealthCard('')).toBe('not on file');
  });

  it('infers specialty packs from appointment text', () => {
    const cases: Array<[string, string]> = [
      ['Nephrology follow-up CKD', 'nephrology'],
      ['Pre-op anesthesia clinic', 'preop_anesthesia'],
      ['Family doctor checkup', 'primary_care'],
      ['Cardiology echo', 'cardiology'],
      ['Pediatric well-child vaccine', 'pediatrics'],
      ['Respiratory asthma review', 'respiratory'],
      ['Dermatology mole check', 'dermatology'],
      ['ER visit follow-up', 'er_811'],
    ];
    for (const [text, expected] of cases) {
      expect(inferSpecialtyFromText(text)).toBe(expected);
    }
    expect(
      documentsForSpecialty(inferSpecialtyFromText('Cardiology echo')).length,
    ).toBeGreaterThan(2);
  });

  it('builds visit packet completeness from identity', () => {
    const summary = buildVisitPacketSummary({
      patientId: 'pt-self-01',
      identity: {
        patientId: 'pt-self-01',
        legalName: 'Alex Ellis',
        dateOfBirth: '1984-01-01',
        healthCardNumber: '987654321',
        phone: '306-555-0100',
        emergencyContactName: 'Sam',
        allergiesWithReactions: 'Penicillin — rash',
        updatedAt: new Date().toISOString(),
      },
      profile: {
        patientId: 'pt-self-01',
        fullName: 'Alex Ellis',
        ageYears: 42,
        sex: 'unspecified',
        relationshipLabel: 'self',
        chronicConditions: ['Hyperlipidemia'],
        activeMedications: [{ name: 'Atorvastatin', dose: '20mg' }],
      },
    });
    expect(summary.completeCount).toBeGreaterThan(4);
    expect(summary.identityLine).toMatch(/Alex|card/);
  });

  it('builds personal prep packet without disposition advice', () => {
    const profile: PatientVaultProfile = {
      patientId: 'pt-self-01',
      fullName: 'Alex Ellis',
      ageYears: 42,
      sex: 'unspecified',
      relationshipLabel: 'self',
      chronicConditions: [],
      activeMedications: [],
    };
    const pack = buildPersonalPrepPacket({
      profile,
      identity: null,
      symptoms: ['Mild fever'],
      contextChips: ['Started earlier today'],
    });
    expect(pack.title).toMatch(/prep/i);
    expect(pack.notice).toMatch(/does not diagnose/i);
    expect(pack.whatToHaveReady.length).toBeGreaterThan(0);
    const blob = JSON.stringify(pack).toLowerCase();
    expect(blob).not.toMatch(/you should go to the er/);
    expect(blob).not.toMatch(/diagnosis:/);
  });
});
