import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { parseRoute, routeHref } from './routing';
import { detectSource } from './utils';
import type { PlatformSource } from './types';

export function currentSource(): PlatformSource {
  return detectSource(Capacitor.isNativePlatform(), Capacitor.getPlatform());
}

export async function initializeNative(): Promise<void> {
  if ('serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
    try {
      await navigator.serviceWorker.register('/sw.js');
    } catch {
      // PWA offline shell is progressive enhancement.
    }
  }
  if (!Capacitor.isNativePlatform()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#fff7ed' });
  } catch {
    // Status bar styling is non-critical.
  }
  try {
    await SplashScreen.hide();
  } catch {
    // Splash auto-hide is configured too.
  }
}

/**
 * Android hardware back: close an open drawer/dialog first (components mark
 * themselves with data-overlay-open), otherwise use hash history, and only
 * exit from the customer home page.
 */
export function installAndroidBackButton(): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') return () => undefined;
  const handlePromise = App.addListener('backButton', ({ canGoBack }) => {
    const overlay = document.querySelector<HTMLElement>('[data-overlay-open="true"]');
    if (overlay) {
      overlay.dispatchEvent(new CustomEvent('lf:close-overlay', { bubbles: true }));
      return;
    }
    const route = parseRoute();
    if (route.name === 'dashboard') {
      window.location.hash = routeHref('home').slice(1);
      return;
    }
    if (route.name !== 'home' || route.section) {
      if (canGoBack) window.history.back();
      else window.location.hash = routeHref('home').slice(1);
      return;
    }
    void App.exitApp();
  });
  return () => { void handlePromise.then((handle) => handle.remove()); };
}
