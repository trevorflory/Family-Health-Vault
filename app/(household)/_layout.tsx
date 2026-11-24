import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { colors } from '../../theme/tokens';

/**
 * Sandwich caregiver shell: sticky person scope lives in each screen's chrome;
 * tabs are the five household jobs.
 */
export default function HouseholdLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.brand },
        headerTintColor: colors.onBrand,
        headerTitleStyle: { fontWeight: '700', fontSize: 18 },
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          ...(Platform.OS === 'web' ? { height: 58 } : null),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{ title: 'Today', tabBarLabel: 'Today' }}
      />
      <Tabs.Screen
        name="visit"
        options={{ title: 'Visit', tabBarLabel: 'Visit' }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarLabel: 'History' }}
      />
      <Tabs.Screen
        name="share"
        options={{ title: 'Share', tabBarLabel: 'Share' }}
      />
      <Tabs.Screen
        name="emergency"
        options={{ title: 'Emergency', tabBarLabel: 'Emergency' }}
      />
    </Tabs>
  );
}
