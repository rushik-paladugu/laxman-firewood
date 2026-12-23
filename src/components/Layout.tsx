import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { CUSTOMER_WHATSAPP_ENQUIRY } from '../lib/constants';
import { routeHref, type Route } from '../lib/routing';
import type { BusinessSettings } from '../lib/types';
import { formatIndianMobile, telHref, whatsappHref } from '../lib/utils';
import { Icon } from './Icon';

interface LayoutProps {
  settings: BusinessSettings;
  route: Route;
  mode: 'supabase' | 'demo';
  children: ReactNode;
}

const NAV = [
  { label: 'Home', href: routeHref('home'), route: 'home' },
  { label: 'Wood Types', href: routeHref('home', { section: 'wood-types' }), section: 'wood-types' },
  { label: 'How It Works', href: routeHref('home', { section: 'how-it-works' }), section: 'how-it-works' },
  { label: 'Order', href: routeHref('order'), route: 'order' },
  { label: 'Track Order', href: routeHref('track'), route: 'track' },
  { label: 'Contact', href: routeHref('home', { section: 'contact' }), section: 'contact' },
] as const;

function isActive(item: (typeof NAV)[number], route: Route): boolean {
  if ('section' in item && item.section) return route.name === 'home' && route.section === item.section;
  return 'route' in item && route.name === item.route && !route.section;
}

export function Layout({ settings, route, mode, children }: LayoutProps) {
  const routeKey = `${route.name}:${route.section ?? ''}`;
  const [drawerRoute, setDrawerRoute] = useState<string | null>(null);
  const drawerOpen = drawerRoute === routeKey;
  const setDrawerOpen = useCallback((open: boolean) => setDrawerRoute(open ? routeKey : null), [routeKey]);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const whatsapp = whatsappHref(settings.whatsappNumber, CUSTOMER_WHATSAPP_ENQUIRY);
  const firstCall = settings.callNumbers[0] ?? '8919349920';

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDrawerOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const onClose = () => {
      setDrawerOpen(false);
      menuButtonRef.current?.focus();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('lf:close-overlay', onClose);
    document.body.classList.add('overlay-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('lf:close-overlay', onClose);
      document.body.classList.remove('overlay-open');
    };
  }, [drawerOpen, setDrawerOpen]);

  const closeDrawer = () => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  };

  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="site-header">
        <div className="container header-inner">
          <a className="brand" href={routeHref('home')} aria-label="Laxman Firewood home">
            <span className="brand-mark"><Icon name="flame" size={26} /></span>
            <span className="brand-text">
              <strong>Laxman Firewood</strong>
              <small>Hyderabad delivery</small>
            </span>
          </a>

          <nav className="desktop-nav" aria-label="Customer navigation">
            {NAV.map((item) => (
              <a
                key={item.label}
                href={item.href}
                className={isActive(item, route) ? 'active' : undefined}
                aria-current={isActive(item, route) ? 'page' : undefined}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="header-actions">
            <a className="button button-ghost header-call" href={telHref(firstCall)}>
              <Icon name="phone" size={19} /> <span>Call</span>
            </a>
            <a className="button button-whatsapp header-whatsapp" href={whatsapp} target="_blank" rel="noreferrer">
              <Icon name="chat" size={19} /> <span>WhatsApp</span>
            </a>
            <a className="button button-primary header-order" href={routeHref('order')}>Order Wood</a>
            <button
              ref={menuButtonRef}
              className="icon-button menu-button"
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-navigation"
              onClick={() => setDrawerOpen(true)}
            >
              <Icon name="menu" />
            </button>
          </div>
        </div>
        {mode === 'demo' && (
          <div className="demo-banner" role="status">
            Demo mode: Supabase is not connected yet. Orders stay on this device only.
          </div>
        )}
      </header>

      {drawerOpen && (
        <div className="drawer-backdrop" onMouseDown={closeDrawer}>
          <aside
            id="mobile-navigation"
            className="mobile-drawer"
            aria-label="Mobile navigation"
            data-overlay-open="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <a className="brand" href={routeHref('home')} onClick={closeDrawer}>
                <span className="brand-mark"><Icon name="flame" size={24} /></span>
                <span className="brand-text"><strong>Laxman Firewood</strong><small>Menu</small></span>
              </a>
              <button ref={closeButtonRef} className="icon-button" type="button" aria-label="Close navigation menu" onClick={closeDrawer}>
                <Icon name="close" />
              </button>
            </div>
            <nav className="drawer-nav" aria-label="Customer mobile navigation">
              {NAV.map((item) => (
                <a
                  key={item.label}
                  href={item.href}
                  className={isActive(item, route) ? 'active' : undefined}
                  aria-current={isActive(item, route) ? 'page' : undefined}
                  onClick={closeDrawer}
                >
                  {item.label}
                </a>
              ))}
              <a href={routeHref('support')} onClick={closeDrawer}>Support</a>
              <a href={routeHref('owner')} onClick={closeDrawer}>Owner login</a>
            </nav>
            <div className="drawer-actions">
              <a className="button button-primary button-block" href={routeHref('order')} onClick={closeDrawer}>Order Wood</a>
              <a className="button button-whatsapp button-block" href={whatsapp} target="_blank" rel="noreferrer">
                <Icon name="chat" size={20} /> WhatsApp {formatIndianMobile(settings.whatsappNumber)}
              </a>
              {settings.callNumbers.map((number) => (
                <a key={number} className="button button-secondary button-block" href={telHref(number)}>
                  <Icon name="phone" size={20} /> Call {formatIndianMobile(number)}
                </a>
              ))}
            </div>
          </aside>
        </div>
      )}

      <main id="main-content" className="site-main" tabIndex={-1}>{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <section aria-labelledby="footer-brand">
            <h2 id="footer-brand">Laxman Firewood</h2>
            <p>Dry neem, babool and mango firewood for restaurants, bakeries, hostels, sweet shops and commercial kitchens across Hyderabad.</p>
            <p className="footer-note">Prices are negotiable. Exact weight may vary and final weight is confirmed on the weighbridge.</p>
          </section>
          <nav aria-label="Footer navigation">
            <h2>Quick links</h2>
            <a href={routeHref('home')}>Home</a>
            <a href={routeHref('home', { section: 'wood-types' })}>Wood Types</a>
            <a href={routeHref('order')}>Order Wood</a>
            <a href={routeHref('track')}>Track Order</a>
            <a href={routeHref('owner')}>Owner login</a>
          </nav>
          <nav aria-label="Help and legal navigation">
            <h2>Help</h2>
            <a href={routeHref('support')}>Support / Contact</a>
            <a href={routeHref('privacy')}>Privacy Policy</a>
            <a href={routeHref('terms')}>Terms</a>
            <a href={routeHref('delete-account')}>Data deletion request</a>
          </nav>
          <section aria-labelledby="footer-contact">
            <h2 id="footer-contact">Contact</h2>
            {settings.callNumbers.map((number) => (
              <a key={number} href={telHref(number)}>Call {formatIndianMobile(number)}</a>
            ))}
            <a href={whatsapp} target="_blank" rel="noreferrer">WhatsApp {formatIndianMobile(settings.whatsappNumber)}</a>
            {settings.supportEmail && <a href={`mailto:${settings.supportEmail}`}>{settings.supportEmail}</a>}
            {settings.businessAddress && <p>{settings.businessAddress}</p>}
          </section>
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getFullYear()} Laxman Firewood</span>
          <span>Serving Hyderabad</span>
        </div>
      </footer>

      <nav className="mobile-bottom-nav" aria-label="Mobile quick navigation">
        <a href={routeHref('home')} className={route.name === 'home' && !route.section ? 'active' : undefined} aria-current={route.name === 'home' && !route.section ? 'page' : undefined}>
          <Icon name="home" size={21} /><span>Home</span>
        </a>
        <a href={routeHref('order')} className={route.name === 'order' ? 'active' : undefined} aria-current={route.name === 'order' ? 'page' : undefined}>
          <Icon name="order" size={21} /><span>Order</span>
        </a>
        <a href={routeHref('track')} className={route.name === 'track' ? 'active' : undefined} aria-current={route.name === 'track' ? 'page' : undefined}>
          <Icon name="track" size={21} /><span>Track</span>
        </a>
        <a href={whatsapp} target="_blank" rel="noreferrer">
          <Icon name="chat" size={21} /><span>WhatsApp</span>
        </a>
        <a href={telHref(firstCall)}>
          <Icon name="phone" size={21} /><span>Call</span>
        </a>
      </nav>
    </div>
  );
}

export function PageIntro({ eyebrow, title, description }: { eyebrow: string; title: string; description?: string }) {
  return (
    <div className="page-intro">
      <a className="back-link" href={routeHref('home')}>← Back to home</a>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {description && <p className="lead">{description}</p>}
    </div>
  );
}
