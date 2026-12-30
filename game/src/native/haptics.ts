import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

let enabled = true;

export function setHapticsEnabled(v: boolean): void {
  enabled = v;
}

export function haptic(kind: 'nearMiss' | 'crash' | 'checkpoint' | 'nitro'): void {
  if (!enabled || !Capacitor.isNativePlatform()) return;
  switch (kind) {
    case 'nearMiss':
      void Haptics.impact({ style: ImpactStyle.Light });
      break;
    case 'nitro':
      void Haptics.impact({ style: ImpactStyle.Medium });
      break;
    case 'checkpoint':
      void Haptics.notification({ type: NotificationType.Success });
      break;
    case 'crash':
      void Haptics.notification({ type: NotificationType.Error });
      break;
  }
}
