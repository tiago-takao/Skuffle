import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

export const triggerHaptic = async (type: 'light' | 'medium' | 'heavy' | 'success' | 'error' | 'warning' = 'light') => {
  try {
    switch (type) {
      case 'light':
        await Haptics.impact({ style: ImpactStyle.Light });
        break;
      case 'medium':
        await Haptics.impact({ style: ImpactStyle.Medium });
        break;
      case 'heavy':
        await Haptics.impact({ style: ImpactStyle.Heavy });
        break;
      case 'success':
        await Haptics.notification({ type: NotificationType.Success });
        break;
      case 'error':
        await Haptics.notification({ type: NotificationType.Error });
        break;
      case 'warning':
        await Haptics.notification({ type: NotificationType.Warning });
        break;
    }
  } catch {
    // Fallback to browser web vibration if Capacitor is not present
    if (typeof window !== 'undefined' && 'navigator' in window && navigator.vibrate) {
      if (type === 'light') navigator.vibrate(20);
      else if (type === 'medium') navigator.vibrate(40);
      else if (type === 'heavy') navigator.vibrate(80);
      else if (type === 'success') navigator.vibrate([30, 50, 60]);
      else if (type === 'error') navigator.vibrate([60, 40, 60]);
    }
  }
};
