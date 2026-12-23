import { Capacitor } from '@capacitor/core';
import { PushNotifications } from '@capacitor/push-notifications';
import { registerPushDevice } from './repository';
import type { Order } from './types';
import { orderItemsSummary } from './utils';

let audioContext: AudioContext | null = null;

export function playAlertSound(): void {
  try {
    audioContext ??= new AudioContext();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(1174, audioContext.currentTime + 0.14);
    gain.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, audioContext.currentTime + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.42);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.45);
  } catch {
    // Sound is optional; browsers may block it until the owner interacts.
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  return Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string): boolean {
  if (!('Notification' in window) || Notification.permission !== 'granted') return false;
  const notification = new Notification(title, {
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    tag: 'laxman-firewood-new-order',
  });
  notification.onclick = () => {
    window.focus();
    window.location.hash = '/dashboard?tab=orders';
    notification.close();
  };
  return true;
}

export function notifyNewOrder(order: Order, options: { sound: boolean; browser: boolean }): void {
  if (options.sound) playAlertSound();
  if (options.browser) {
    showBrowserNotification(
      `New order ${order.orderCode}`,
      `${order.shopName} • ${order.mobile} • ${orderItemsSummary(order)} • ${order.deliveryDate} ${order.deliveryTime}`,
    );
  }
}

export async function enableNativePush(): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Push registration is available in the Android/iOS app. On the website, enable browser notifications.');
  }
  const platform = Capacitor.getPlatform();
  if (platform !== 'android' && platform !== 'ios') throw new Error('Unsupported native platform.');

  let permission = await PushNotifications.checkPermissions();
  if (permission.receive === 'prompt' || permission.receive === 'prompt-with-rationale') {
    permission = await PushNotifications.requestPermissions();
  }
  if (permission.receive !== 'granted') throw new Error('Notification permission was not granted.');

  const token = await new Promise<string>((resolve, reject) => {
    let registrationHandle: { remove: () => Promise<void> } | undefined;
    let errorHandle: { remove: () => Promise<void> } | undefined;
    const timeout = window.setTimeout(() => reject(new Error('Push registration timed out. Check FCM/APNs setup.')), 20000);
    const cleanup = () => {
      window.clearTimeout(timeout);
      void registrationHandle?.remove();
      void errorHandle?.remove();
    };
    void PushNotifications.addListener('registration', (result) => {
      cleanup();
      resolve(result.value);
    }).then((handle) => { registrationHandle = handle; });
    void PushNotifications.addListener('registrationError', (error) => {
      cleanup();
      reject(new Error(error.error || 'Push registration failed. Check FCM/APNs setup.'));
    }).then((handle) => { errorHandle = handle; });
    void PushNotifications.register().catch((error: unknown) => {
      cleanup();
      reject(error instanceof Error ? error : new Error('Push registration failed.'));
    });
  });

  await registerPushDevice(token, platform);
  return token;
}

export function installNativePushListeners(onOpenOrders: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  const handles: Array<Promise<{ remove: () => Promise<void> }>> = [
    PushNotifications.addListener('pushNotificationReceived', () => {
      // Dashboard Realtime/polling shows the in-app banner; this listener keeps
      // foreground push handling explicit and avoids duplicate toasts.
    }),
    PushNotifications.addListener('pushNotificationActionPerformed', () => onOpenOrders()),
  ];
  return () => {
    handles.forEach((handle) => { void handle.then((listener) => listener.remove()); });
  };
}
