import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useDigestNotificationRouting } from '../hooks/useDigestNotificationRouting';
import {
  getVaultSyncDebugSummary,
  isVaultDebugEnabled,
  type VaultSyncDebugSummary,
} from '../services/vaultPackDebug';
import { pullVaultPackFromHost } from '../services/vaultPack';
import { colors } from '../theme/tokens';

/** iPhone 14 / 15 logical size — QA phone frame only (not product chrome). */
const PHONE_WIDTH = 390;
const PHONE_HEIGHT = 844;
/** Full-width laptop/desktop web when viewport is at least this wide. */
const FULL_WIDTH_BREAKPOINT = 768;

function useForcePhoneFrame(): boolean {
  return useMemo(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    try {
      return new URLSearchParams(window.location.search).get('phoneFrame') === '1';
    } catch {
      return false;
    }
  }, []);
}

/**
 * Laptop/desktop: full-width app. Narrow web or `?phoneFrame=1`: 390×844 QA frame.
 */
function WebShell({ children }: { children: ReactNode }) {
  const { width } = useWindowDimensions();
  const forcePhone = useForcePhoneFrame();

  if (Platform.OS !== 'web') {
    return <>{children}</>;
  }

  const usePhoneFrame = forcePhone || width < FULL_WIDTH_BREAKPOINT;
  if (!usePhoneFrame) {
    return (
      <View style={styles.fullBleed} accessibilityLabel="Full-width web vault">
        {children}
      </View>
    );
  }

  return (
    <View style={styles.backdrop} accessibilityLabel="Phone-sized review frame">
      <Text style={styles.hint}>
        Review frame · {PHONE_WIDTH}×{PHONE_HEIGHT}
        {forcePhone ? ' · ?phoneFrame=1' : ''}
      </Text>
      <View style={styles.phoneChrome}>
        <View style={styles.phoneNotch} />
        <View style={styles.phoneScreen}>{children}</View>
      </View>
    </View>
  );
}

function VaultDebugHint() {
  const [summary, setSummary] = useState<VaultSyncDebugSummary | null>(null);
  const enabled = Platform.OS === 'web' && isVaultDebugEnabled();

  useEffect(() => {
    if (!enabled) return;
    const tick = () => setSummary(getVaultSyncDebugSummary());
    tick();
    const id = setInterval(tick, 2000);
    return () => clearInterval(id);
  }, [enabled]);

  if (!enabled) return null;
  const line = summary
    ? `vaultDebug · host ${summary.host ?? 'none'} · pull ${summary.lastPullOk ? 'ok' : '—'} · applied ${summary.lastAppliedCount}`
    : 'vaultDebug · waiting for first pull';
  return (
    <Text style={styles.vaultDebug} accessibilityLabel="Vault sync debug">
      {line}
    </Text>
  );
}

export default function RootLayout() {
  useDigestNotificationRouting();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    void pullVaultPackFromHost();
    const id = setInterval(() => {
      void pullVaultPackFromHost();
    }, 15000);
    return () => clearInterval(id);
  }, []);

  return (
    <WebShell>
      <VaultDebugHint />
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.brand },
          headerTintColor: colors.onBrand,
          headerTitleStyle: { fontWeight: '700', fontSize: 20 },
          contentStyle: { backgroundColor: colors.canvas },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Family Health Vault' }} />
        <Stack.Screen
          name="(household)"
          options={{ headerShown: false, title: 'Household' }}
        />
        <Stack.Screen name="clinicShare" options={{ title: 'Share with clinic' }} />
        <Stack.Screen name="family/index" options={{ title: 'My Family' }} />
        <Stack.Screen
          name="patient/[id]/index"
          options={{ title: 'Care hub' }}
        />
        <Stack.Screen
          name="patient/[id]/appointments"
          options={{ title: 'Medical Appointments' }}
        />
        <Stack.Screen
          name="patient/[id]/appointmentPrep"
          options={{ title: 'Appointment Prep' }}
        />
        <Stack.Screen
          name="patient/[id]/prescriptions"
          options={{ title: 'Prescriptions' }}
        />
        <Stack.Screen
          name="patient/[id]/vitals"
          options={{ title: 'Vitals (local)' }}
        />
        <Stack.Screen
          name="patient/[id]/events"
          options={{ title: 'MedicalEvents inbox' }}
        />
        <Stack.Screen
          name="patient/[id]/profile"
          options={{ title: 'Profile & visit identity' }}
        />
        <Stack.Screen
          name="patient/[id]/myStory"
          options={{ title: 'My Story' }}
        />
        <Stack.Screen
          name="patient/[id]/foiWizard"
          options={{ title: 'FOI Record Request' }}
        />
        <Stack.Screen
          name="patient/[id]/foiStatus"
          options={{ title: 'FOI Status' }}
        />
        <Stack.Screen
          name="patient/[id]/call811Prep"
          options={{ title: 'Symptom Checker' }}
        />
        <Stack.Screen
          name="patient/[id]/sbarExport"
          options={{ title: 'Export Visit SBAR' }}
        />
        <Stack.Screen
          name="patient/[id]/insights"
          options={{ title: 'Visit Prep Insights' }}
        />
        <Stack.Screen
          name="patient/[id]/portalSync"
          options={{ title: 'Authority Sync' }}
        />
        <Stack.Screen
          name="patient/[id]/askVault"
          options={{ title: 'Ask My Vault' }}
        />
        <Stack.Screen
          name="patient/[id]/uploadDoc"
          options={{ title: 'Upload Document' }}
        />
        <Stack.Screen
          name="patient/[id]/voiceDebrief"
          options={{ title: 'Visit Debrief' }}
        />
        <Stack.Screen
          name="patient/[id]/emergencyPass"
          options={{
            title: 'Emergency Pass',
            headerStyle: { backgroundColor: '#000000' },
            headerTintColor: '#ffffff',
          }}
        />
        <Stack.Screen
          name="patient/[id]/proxyAccess"
          options={{ title: 'Proxy Access' }}
        />
        <Stack.Screen
          name="patient/[id]/shareStory"
          options={{ title: 'Share the story' }}
        />
        <Stack.Screen
          name="digest/daily"
          options={{ title: 'Today' }}
        />
        <Stack.Screen
          name="digest/weekly"
          options={{ title: 'My Week' }}
        />
        <Stack.Screen
          name="symptom-checker"
          options={{ title: 'Symptom Checker' }}
        />
        <Stack.Screen
          name="delegate/[token]"
          options={{ title: 'Aide Access' }}
        />
        <Stack.Screen
          name="delegate/log"
          options={{ title: 'Shift Handover Log' }}
        />
        <Stack.Screen
          name="sandbox/index"
          options={{ title: 'QA Sandbox' }}
        />
        <Stack.Screen
          name="sandbox/ehrSimulator"
          options={{ title: 'EHR Ingest Simulator' }}
        />
        <Stack.Screen
          name="sandbox/aiTest"
          options={{ title: 'Local LLM Sandbox' }}
        />
        <Stack.Screen
          name="qa-links"
          options={{ title: 'QA Links' }}
        />
        <Stack.Screen
          name="family-feed/index"
          options={{ title: 'Family feed' }}
        />
        <Stack.Screen
          name="family-feed/[residentId]"
          options={{ title: 'Family feed' }}
        />
        <Stack.Screen
          name="family-feed/upgrade"
          options={{ title: 'WALLET_PRO' }}
        />
        <Stack.Screen
          name="patient/[id]/familyTree"
          options={{ title: 'Family health tree' }}
        />
        <Stack.Screen
          name="upload/[token]"
          options={{ title: 'Drop a document' }}
        />
      </Stack>
    </WebShell>
  );
}

const styles = StyleSheet.create({
  fullBleed: {
    flex: 1,
    backgroundColor: '#f4f7f5',
    ...(Platform.OS === 'web' ? ({ minHeight: '100vh' } as object) : null),
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1a2e2f',
    paddingVertical: 24,
    ...(Platform.OS === 'web'
      ? ({ minHeight: '100vh' } as object)
      : null),
  },
  hint: {
    color: '#9bb3b3',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
    letterSpacing: 0.4,
  },
  vaultDebug: {
    color: '#7a9a9b',
    fontSize: 10,
    fontWeight: '500',
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  phoneChrome: {
    width: PHONE_WIDTH,
    height: PHONE_HEIGHT,
    borderRadius: 36,
    backgroundColor: '#0a1616',
    padding: 10,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#2c4546',
  },
  phoneNotch: {
    alignSelf: 'center',
    width: 120,
    height: 28,
    borderRadius: 16,
    backgroundColor: '#0a1616',
    marginBottom: 4,
    zIndex: 2,
  },
  phoneScreen: {
    flex: 1,
    borderRadius: 26,
    overflow: 'hidden',
    backgroundColor: colors.canvas,
  },
});
