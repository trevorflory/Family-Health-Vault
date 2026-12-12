import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { armDigestNotificationsIfConsented } from '../services/digestNotificationConsent';
import { subscribeDigestNotificationRouting } from '../services/notificationScheduler';

/**
 * Open daily/weekly digest screens when the caregiver taps a scheduled
 * local notification (foreground/background) or launches from a cold-start tap.
 * Also re-arms schedules when DIGEST_NOTIFICATIONS consent is already granted.
 * No-op on web — expo-notifications response APIs are native-only.
 */
export function useDigestNotificationRouting(): void {
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void armDigestNotificationsIfConsented();
    return subscribeDigestNotificationRouting((href) => {
      router.push(href);
    });
  }, [router]);
}
