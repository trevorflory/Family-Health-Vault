import { Link, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  DEMO_SELF_ID,
  buildHouseholdForNow,
} from '../../../data/caregiverHousehold';
import { getPatientVaultProfile } from '../../../data/patientVault';
import {
  getProfileOverride,
  setProfileOverride,
} from '../../../db/profileOverrides';
import { getVisitIdentity, setVisitIdentity } from '../../../db/visitIdentity';
import { maskHealthCard } from '../../../types/clinicIntake';

/**
 * Local profile + Visit Identity (clinic registration fields).
 */
export default function ProfileEditScreen() {
  const { id: patientId } = useLocalSearchParams<{ id: string }>();
  const base = patientId ? getPatientVaultProfile(patientId) : undefined;
  const fixtureDep =
    patientId &&
    buildHouseholdForNow()?.dependants.find(
      (d) => d.dependant.patientId === patientId,
    )?.dependant;
  const isSelf = patientId === DEMO_SELF_ID;

  const [preferredName, setPreferredName] = useState('');
  const [nickname, setNickname] = useState('');
  const [ageText, setAgeText] = useState('');
  const [city, setCity] = useState('');
  const [hidden, setHidden] = useState(false);
  const [conditionsText, setConditionsText] = useState('');
  const [allergiesText, setAllergiesText] = useState('');

  const [legalName, setLegalName] = useState('');
  const [dob, setDob] = useState('');
  const [sex, setSex] = useState('');
  const [healthCard, setHealthCard] = useState('');
  const [healthCardInput, setHealthCardInput] = useState('');
  const [healthProvince, setHealthProvince] = useState('SK');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [language, setLanguage] = useState('English');
  const [needsInterpreter, setNeedsInterpreter] = useState(false);
  const [emergencyName, setEmergencyName] = useState('');
  const [emergencyRelation, setEmergencyRelation] = useState('');
  const [emergencyPhone, setEmergencyPhone] = useState('');
  const [pharmacy, setPharmacy] = useState('');
  const [pharmacyPhone, setPharmacyPhone] = useState('');
  const [pcp, setPcp] = useState('');
  const [allergiesReactions, setAllergiesReactions] = useState('');
  const [surgeries, setSurgeries] = useState('');
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!patientId) return;
    const [ov, identity] = await Promise.all([
      getProfileOverride(patientId),
      getVisitIdentity(patientId),
    ]);
    const hh = buildHouseholdForNow()?.dependants.find(
      (d) => d.dependant.patientId === patientId,
    )?.dependant;
    setPreferredName(ov?.preferredName ?? base?.preferredName ?? '');
    setNickname(ov?.nickname ?? hh?.nickname ?? '');
    setAgeText(String(ov?.ageYears ?? hh?.ageYears ?? ''));
    setCity(ov?.city ?? hh?.city ?? identity?.city ?? '');
    setHidden(ov?.hidden === true);
    setConditionsText(
      ov?.conditionsText ?? (base?.chronicConditions ?? []).join(', '),
    );
    setAllergiesText(ov?.allergiesText ?? '');

    setLegalName(identity?.legalName ?? base?.fullName ?? '');
    setDob(identity?.dateOfBirth ?? '');
    setSex(identity?.sex ?? base?.sex ?? '');
    setHealthCard(identity?.healthCardNumber ?? '');
    setHealthCardInput('');
    setHealthProvince(identity?.healthCardProvince ?? 'SK');
    setPhone(identity?.phone ?? '');
    setEmail(identity?.email ?? '');
    setAddressLine(identity?.addressLine ?? '');
    setPostalCode(identity?.postalCode ?? '');
    setLanguage(identity?.preferredLanguage ?? 'English');
    setNeedsInterpreter(identity?.needsInterpreter === true);
    setEmergencyName(identity?.emergencyContactName ?? '');
    setEmergencyRelation(identity?.emergencyContactRelation ?? '');
    setEmergencyPhone(identity?.emergencyContactPhone ?? '');
    setPharmacy(identity?.preferredPharmacy ?? '');
    setPharmacyPhone(identity?.preferredPharmacyPhone ?? '');
    setPcp(identity?.primaryCareProvider ?? '');
    setAllergiesReactions(
      identity?.allergiesWithReactions ?? ov?.allergiesText ?? '',
    );
    setSurgeries(identity?.surgeriesHistory ?? '');
  }, [patientId, base?.preferredName, base?.chronicConditions, base?.fullName, base?.sex]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function onSave() {
    if (!patientId) return;
    const parsedAge = Number.parseInt(ageText, 10);
    const [ovRow, idRow] = await Promise.all([
      setProfileOverride({
        patientId,
        preferredName,
        nickname: isSelf ? 'Myself' : nickname,
        ageYears: Number.isFinite(parsedAge) ? parsedAge : undefined,
        city,
        hidden: isSelf ? false : hidden,
        conditionsText,
        allergiesText: allergiesReactions || allergiesText,
      }),
      setVisitIdentity({
        patientId,
        legalName,
        preferredName: preferredName || nickname,
        dateOfBirth: dob,
        sex,
        healthCardNumber: healthCardInput.trim() || healthCard,
        healthCardProvince: healthProvince,
        phone,
        email,
        addressLine,
        city,
        postalCode,
        preferredLanguage: language,
        needsInterpreter,
        emergencyContactName: emergencyName,
        emergencyContactRelation: emergencyRelation,
        emergencyContactPhone: emergencyPhone,
        preferredPharmacy: pharmacy,
        preferredPharmacyPhone: pharmacyPhone,
        primaryCareProvider: pcp,
        allergiesWithReactions: allergiesReactions,
        surgeriesHistory: surgeries,
      }),
    ]);
    setSavedAt(idRow.updatedAt || ovRow.updatedAt);
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.heading}>Profile & visit identity</Text>
      <Text style={styles.lede}>
        Clinic registration fields feed SBAR, 811, and the Visit packet. Health
        card numbers are masked on screen and never logged.
      </Text>

      <Text style={styles.group}>Household tile</Text>
      <Text style={styles.label}>Nickname (tiles & digests)</Text>
      <TextInput
        style={styles.input}
        value={isSelf ? 'Myself' : nickname}
        onChangeText={setNickname}
        editable={!isSelf}
      />
      {!isSelf ? (
        <View style={styles.switchRow}>
          <Text style={styles.switchLabel}>Hide from Home / My Family</Text>
          <Switch value={hidden} onValueChange={setHidden} />
        </View>
      ) : null}

      <Text style={styles.group}>Visit identity (registration)</Text>
      <Text style={styles.label}>Legal name</Text>
      <TextInput style={styles.input} value={legalName} onChangeText={setLegalName} />
      <Text style={styles.label}>Preferred name</Text>
      <TextInput
        style={styles.input}
        value={preferredName}
        onChangeText={setPreferredName}
      />
      <Text style={styles.label}>Date of birth (YYYY-MM-DD)</Text>
      <TextInput
        style={styles.input}
        value={dob}
        onChangeText={setDob}
        placeholder="1962-04-12"
      />
      <Text style={styles.label}>Sex (as on file)</Text>
      <TextInput style={styles.input} value={sex} onChangeText={setSex} />
      <Text style={styles.label}>
        Health card / PHN / HSN
        {healthCard ? ` · ${maskHealthCard(healthCard)}` : ''}
      </Text>
      <TextInput
        style={styles.input}
        value={healthCardInput}
        onChangeText={setHealthCardInput}
        placeholder={
          healthCard ? maskHealthCard(healthCard) : 'Health card / PHN / HSN'
        }
        placeholderTextColor="#8aa0a1"
        autoCapitalize="characters"
      />
      {healthCard && !healthCardInput.trim() ? (
        <Text style={styles.meta}>
          Saved number kept unless you type a replacement.
        </Text>
      ) : null}
      <Text style={styles.label}>Health card province</Text>
      <TextInput
        style={styles.input}
        value={healthProvince}
        onChangeText={setHealthProvince}
      />
      <Text style={styles.label}>Age (years)</Text>
      <TextInput
        style={styles.input}
        value={ageText}
        onChangeText={setAgeText}
        keyboardType="number-pad"
      />
      <Text style={styles.label}>Phone</Text>
      <TextInput
        style={styles.input}
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <Text style={styles.label}>Email</Text>
      <TextInput
        style={styles.input}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Text style={styles.label}>Address</Text>
      <TextInput
        style={styles.input}
        value={addressLine}
        onChangeText={setAddressLine}
      />
      <Text style={styles.label}>City</Text>
      <TextInput style={styles.input} value={city} onChangeText={setCity} />
      <Text style={styles.label}>Postal code</Text>
      <TextInput
        style={styles.input}
        value={postalCode}
        onChangeText={setPostalCode}
        autoCapitalize="characters"
      />
      <Text style={styles.label}>Preferred language</Text>
      <TextInput style={styles.input} value={language} onChangeText={setLanguage} />
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>Interpreter needed</Text>
        <Switch value={needsInterpreter} onValueChange={setNeedsInterpreter} />
      </View>

      <Text style={styles.group}>Emergency & care team</Text>
      <Text style={styles.label}>Emergency contact name</Text>
      <TextInput
        style={styles.input}
        value={emergencyName}
        onChangeText={setEmergencyName}
      />
      <Text style={styles.label}>Relationship</Text>
      <TextInput
        style={styles.input}
        value={emergencyRelation}
        onChangeText={setEmergencyRelation}
      />
      <Text style={styles.label}>Emergency contact phone</Text>
      <TextInput
        style={styles.input}
        value={emergencyPhone}
        onChangeText={setEmergencyPhone}
        keyboardType="phone-pad"
      />
      <Text style={styles.label}>Preferred pharmacy</Text>
      <TextInput style={styles.input} value={pharmacy} onChangeText={setPharmacy} />
      <Text style={styles.label}>Pharmacy phone</Text>
      <TextInput
        style={styles.input}
        value={pharmacyPhone}
        onChangeText={setPharmacyPhone}
        keyboardType="phone-pad"
      />
      <Text style={styles.label}>Family doctor / NP</Text>
      <TextInput style={styles.input} value={pcp} onChangeText={setPcp} />

      <Text style={styles.group}>Clinical context</Text>
      <Text style={styles.label}>Conditions (comma-separated)</Text>
      <TextInput
        style={[styles.input, styles.multi]}
        value={conditionsText}
        onChangeText={setConditionsText}
        multiline
      />
      <Text style={styles.label}>Allergies with reaction type</Text>
      <TextInput
        style={[styles.input, styles.multi]}
        value={allergiesReactions}
        onChangeText={setAllergiesReactions}
        placeholder="e.g. Penicillin — rash; Peanuts — anaphylaxis"
        multiline
      />
      <Text style={styles.label}>Surgeries / hospitalizations</Text>
      <TextInput
        style={[styles.input, styles.multi]}
        value={surgeries}
        onChangeText={setSurgeries}
        multiline
      />

      <Pressable style={styles.primary} onPress={() => void onSave()}>
        <Text style={styles.primaryText}>Save local overrides</Text>
      </Pressable>
      {savedAt ? (
        <Text style={styles.meta}>Saved {savedAt}</Text>
      ) : null}
      {fixtureDep ? (
        <Text style={styles.meta}>
          Demo role: {fixtureDep.role.replace('_', ' ')} · slot {patientId}
        </Text>
      ) : null}
      <Link href={`/patient/${patientId}`} asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.link}>← Care hub</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 8, paddingBottom: 40 },
  heading: { fontSize: 24, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 21, marginBottom: 8 },
  group: {
    marginTop: 12,
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  label: { fontSize: 12, fontWeight: '700', color: '#5a7374' },
  input: {
    borderWidth: 1,
    borderColor: '#d5e2e2',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#fff',
  },
  multi: { minHeight: 72, textAlignVertical: 'top' },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  switchLabel: { fontSize: 14, color: '#0f3d3e', flex: 1, paddingRight: 12 },
  primary: {
    marginTop: 8,
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    padding: 14,
  },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  meta: { fontSize: 12, color: '#5a7374' },
  linkRow: { paddingVertical: 8 },
  link: { color: '#1d5c5e', fontWeight: '600' },
});
