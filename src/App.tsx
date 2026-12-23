import { useEffect, useState } from 'react';
import { Layout } from './components/Layout';
import { DEFAULT_PRODUCTS, DEFAULT_SETTINGS } from './lib/constants';
import { initializeNative, installAndroidBackButton } from './lib/native';
import { installNativePushListeners } from './lib/notifications';
import { loadPublicData, lockOwnerDashboard } from './lib/repository';
import { isOwnerUnlocked, subscribeOwnerLock } from './lib/ownerLock';
import { isSupabaseConfigured } from './lib/supabase';
import { navigate, scrollToSection, useRoute } from './lib/routing';
import type { BusinessSettings, Product } from './lib/types';
import {
  DeleteAccountPage,
  HomePage,
  OrderPage,
  OwnerLoginPage,
  PrivacyPage,
  SupportPage,
  TermsPage,
  TrackPage,
} from './pages/CustomerPages';
import { DashboardPage } from './pages/Dashboard';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export default function App() {
  const route = useRoute();
  const [settings, setSettings] = useState<BusinessSettings>(DEFAULT_SETTINGS);
  const [products, setProducts] = useState<Product[]>(DEFAULT_PRODUCTS);
  const [mode, setMode] = useState<'supabase' | 'demo'>(isSupabaseConfigured ? 'supabase' : 'demo');
  const [loadError, setLoadError] = useState('');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [ownerUnlocked, setOwnerUnlocked] = useState(isOwnerUnlocked());

  useEffect(() => {
    void initializeNative();
    const removeBack = installAndroidBackButton();
    const removePush = installNativePushListeners(() => navigate('dashboard', { tab: 'orders' }));
    return () => {
      removeBack();
      removePush();
    };
  }, []);

  useEffect(() => subscribeOwnerLock(() => setOwnerUnlocked(isOwnerUnlocked())), []);

  useEffect(() => {
    // Returning to any customer/public page locks the owner dashboard.
    if (route.name !== 'dashboard' && route.name !== 'owner' && isOwnerUnlocked()) {
      void lockOwnerDashboard();
    }
  }, [route.name]);

  useEffect(() => {
    let cancelled = false;
    loadPublicData()
      .then((result) => {
        if (cancelled) return;
        setSettings(result.settings);
        setProducts(result.products.length ? result.products : DEFAULT_PRODUCTS);
        setMode(result.mode);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadError(error instanceof Error ? error.message : 'Business details could not load. Showing default details.');
        }
      });
    return () => { cancelled = true; };
  }, [route.name]);

  useEffect(() => {
    const titles: Record<string, string> = {
      home: 'Laxman Firewood — Dry Firewood Delivery in Hyderabad',
      order: 'Order Wood — Laxman Firewood',
      track: 'Track Order — Laxman Firewood',
      privacy: 'Privacy Policy — Laxman Firewood',
      terms: 'Terms — Laxman Firewood',
      support: 'Support — Laxman Firewood',
      'delete-account': 'Data Deletion — Laxman Firewood',
      owner: 'Owner Login — Laxman Firewood',
      dashboard: 'Owner Dashboard — Laxman Firewood',
    };
    document.title = titles[route.name] ?? titles.home;
    if (route.name === 'home' && route.section) {
      const timer = window.setTimeout(() => scrollToSection(route.section as string), 60);
      return () => window.clearTimeout(timer);
    }
  }, [route.name, route.section]);

  useEffect(() => {
    const handler = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (route.name === 'dashboard' && ownerUnlocked) {
    return <DashboardPage initialTab={route.dashboardSection} />;
  }

  return (
    <Layout settings={settings} route={route} mode={mode}>
      {loadError && (
        <div className="container">
          <div className="alert alert-warning" role="status">{loadError}</div>
        </div>
      )}
      {route.name === 'home' && <HomePage settings={settings} products={products} mode={mode} />}
      {route.name === 'order' && <OrderPage settings={settings} products={products} mode={mode} />}
      {route.name === 'track' && <TrackPage settings={settings} />}
      {route.name === 'privacy' && <PrivacyPage settings={settings} />}
      {route.name === 'terms' && <TermsPage settings={settings} />}
      {route.name === 'support' && <SupportPage settings={settings} />}
      {route.name === 'delete-account' && <DeleteAccountPage settings={settings} />}
      {(route.name === 'owner' || route.name === 'dashboard') && <OwnerLoginPage mode={mode} />}
      {installPrompt && route.name === 'home' && (
        <div className="install-banner" role="region" aria-label="Install Laxman Firewood app">
          <div><strong>Install Laxman Firewood</strong><span>Add it to your home screen for quick ordering.</span></div>
          <button
            className="button button-primary"
            type="button"
            onClick={async () => {
              await installPrompt.prompt();
              await installPrompt.userChoice;
              setInstallPrompt(null);
            }}
          >
            Install
          </button>
          <button className="icon-button" type="button" aria-label="Dismiss install prompt" onClick={() => setInstallPrompt(null)}>×</button>
        </div>
      )}
    </Layout>
  );
}
