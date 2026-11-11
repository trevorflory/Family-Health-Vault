import { Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  DEMO_WALLET_PRO_ENTITLEMENT,
  PHONE_VIEWPORTS_2022,
  WALLET_PRO_ANNUAL_PRICE_CAD,
  WALLET_PRO_MONTHLY_PRICE_CAD,
  WALLET_PRO_PLATFORMS,
  WALLET_PRO_TRIAL_DAYS,
  type WalletBillingInterval,
} from '@family-health-vault/shared';
import {
  disableSandboxWalletPro,
  enableSandboxWalletPro,
  getDeviceBillingInterval,
  getDevicePlatforms,
  getDeviceTrialEndsAtISO,
  getDeviceWalletPlan,
  startSandboxWalletTrial,
} from '../../services/walletEntitlements';

/**
 * WALLET_PRO — $20/mo or $200/yr, or 14-day no-card trial. Sandbox unlock for QA.
 */
export default function FamilyFeedUpgradeScreen() {
  const [plan, setPlan] = useState(getDeviceWalletPlan());
  const [platforms, setPlatforms] = useState(getDevicePlatforms());
  const [interval, setInterval] = useState<WalletBillingInterval>(
    getDeviceBillingInterval(),
  );
  const [trialEnds, setTrialEnds] = useState(getDeviceTrialEndsAtISO());

  function refresh() {
    setPlan(getDeviceWalletPlan());
    setPlatforms(getDevicePlatforms());
    setInterval(getDeviceBillingInterval());
    setTrialEnds(getDeviceTrialEndsAtISO());
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.kicker}>Subscription</Text>
      <Text style={styles.heading}>Personal Health Wallet</Text>
      <Text style={styles.price}>
        ${WALLET_PRO_MONTHLY_PRICE_CAD} / month · ${WALLET_PRO_ANNUAL_PRICE_CAD}{' '}
        / year
      </Text>
      <Text style={styles.lede}>
        One plan unlocks the full Family Health Vault on phone, website, and
        desktop. Start a {WALLET_PRO_TRIAL_DAYS}-day trial with no credit card
        (sandbox — Stripe not wired). Freemium stays limited to a non-clinical
        facility timeline.
      </Text>

      <Text style={styles.section}>Included platforms</Text>
      {WALLET_PRO_PLATFORMS.map((p) => (
        <Text key={p} style={styles.bullet}>
          · {p}
        </Text>
      ))}

      <Text style={styles.section}>Paid QA viewports (2022+ phones)</Text>
      <Text style={styles.bullet}>
        · {PHONE_VIEWPORTS_2022.iphoneStandard.width}×
        {PHONE_VIEWPORTS_2022.iphoneStandard.height}{' '}
        {PHONE_VIEWPORTS_2022.iphoneStandard.label}
      </Text>
      <Text style={styles.bullet}>
        · Add ?phoneFrame=1 on wide desktop web to force the QA chrome
      </Text>

      <Text style={styles.meta}>
        Current: {plan}
        {interval ? ` · ${interval}` : ''}
        {trialEnds ? ` · trial ends ${trialEnds.slice(0, 10)}` : ''} · [
        {platforms.join(', ')}]
      </Text>

      <Pressable
        style={styles.cta}
        onPress={() => {
          startSandboxWalletTrial();
          refresh();
        }}
      >
        <Text style={styles.ctaText}>
          Start {WALLET_PRO_TRIAL_DAYS}-day trial (no card)
        </Text>
      </Pressable>
      <Pressable
        style={styles.cta}
        onPress={() => {
          enableSandboxWalletPro('monthly');
          refresh();
        }}
      >
        <Text style={styles.ctaText}>
          Enable {DEMO_WALLET_PRO_ENTITLEMENT.plan} monthly ($
          {WALLET_PRO_MONTHLY_PRICE_CAD})
        </Text>
      </Pressable>
      <Pressable
        style={styles.cta}
        onPress={() => {
          enableSandboxWalletPro('annual');
          refresh();
        }}
      >
        <Text style={styles.ctaText}>
          Enable {DEMO_WALLET_PRO_ENTITLEMENT.plan} annual ($
          {WALLET_PRO_ANNUAL_PRICE_CAD})
        </Text>
      </Pressable>
      <Pressable
        style={styles.secondaryCta}
        onPress={() => {
          disableSandboxWalletPro();
          refresh();
        }}
      >
        <Text style={styles.secondaryCtaText}>Disable PRO (back to FREE_FEED)</Text>
      </Pressable>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Upgrade unlocks</Text>
        <Text style={styles.bullet}>· Documents & portal history</Text>
        <Text style={styles.bullet}>· FOI / access requests</Text>
        <Text style={styles.bullet}>· SBAR export</Text>
        <Text style={styles.bullet}>· Full clinical POA chart views</Text>
      </View>

      <Link href="/family-feed/res-1" asChild>
        <Pressable style={styles.link}>
          <Text style={styles.linkText}>← Back to family feed</Text>
        </Pressable>
      </Link>
      <Link href="/sandbox" asChild>
        <Pressable style={styles.link}>
          <Text style={styles.linkText}>Open QA sandbox</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 20, gap: 10, paddingBottom: 48 },
  kicker: {
    fontSize: 12,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  heading: { fontSize: 26, fontWeight: '700', color: '#0f3d3e' },
  price: { fontSize: 20, fontWeight: '700', color: '#0f3d3e' },
  lede: { fontSize: 15, color: '#355556', lineHeight: 22 },
  section: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: '#5a7374',
    textTransform: 'uppercase',
  },
  bullet: { fontSize: 15, color: '#0f3d3e', lineHeight: 22 },
  meta: { fontSize: 13, color: '#5a7374' },
  cta: {
    backgroundColor: '#0f3d3e',
    borderRadius: 12,
    padding: 14,
    marginTop: 4,
  },
  ctaText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  secondaryCta: {
    backgroundColor: '#eef4f4',
    borderRadius: 12,
    padding: 14,
  },
  secondaryCtaText: { color: '#0f3d3e', fontWeight: '700', textAlign: 'center' },
  card: {
    backgroundColor: '#eef4f4',
    borderRadius: 12,
    padding: 14,
    gap: 4,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f3d3e' },
  link: { paddingVertical: 8 },
  linkText: { color: '#0f3d3e', fontWeight: '600' },
});
