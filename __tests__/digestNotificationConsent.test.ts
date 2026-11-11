import { resetConsents } from '../db/consentRegistry';
import {
  armDigestNotificationsIfConsented,
  disableDigestNotifications,
  enableDigestNotifications,
  hasDigestNotificationConsent,
} from '../services/digestNotificationConsent';

const scheduleDigestNotifications = jest.fn(
  async (_caregiverId?: string) => ({
    dailyId: 'digest-daily-0700',
    weeklyId: 'digest-weekly-sun-1600',
  }),
);
const cancelDigestNotifications = jest.fn(async () => undefined);

jest.mock('../services/notificationScheduler', () => ({
  scheduleDigestNotifications: (caregiverId?: string) =>
    scheduleDigestNotifications(caregiverId),
  cancelDigestNotifications: () => cancelDigestNotifications(),
}));

describe('digestNotificationConsent', () => {
  beforeEach(() => {
    resetConsents();
    scheduleDigestNotifications.mockClear();
    cancelDigestNotifications.mockClear();
  });

  it('does not arm schedules without consent', async () => {
    expect(hasDigestNotificationConsent()).toBe(false);
    await expect(armDigestNotificationsIfConsented()).resolves.toBeNull();
    expect(scheduleDigestNotifications).not.toHaveBeenCalled();
  });

  it('grants consent and schedules on enable', async () => {
    const result = await enableDigestNotifications('cg-sandwich-01');
    expect(hasDigestNotificationConsent()).toBe(true);
    expect(result.dailyId).toBe('digest-daily-0700');
    expect(scheduleDigestNotifications).toHaveBeenCalledWith('cg-sandwich-01');
  });

  it('re-arms when consent already granted', async () => {
    await enableDigestNotifications('cg-sandwich-01');
    scheduleDigestNotifications.mockClear();
    const result = await armDigestNotificationsIfConsented('cg-sandwich-01');
    expect(result?.weeklyId).toBe('digest-weekly-sun-1600');
    expect(scheduleDigestNotifications).toHaveBeenCalledTimes(1);
  });

  it('revokes consent and cancels on disable', async () => {
    await enableDigestNotifications();
    await disableDigestNotifications();
    expect(hasDigestNotificationConsent()).toBe(false);
    expect(cancelDigestNotifications).toHaveBeenCalled();
  });
});
