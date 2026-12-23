import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Icon, type IconName } from '../components/Icon';
import { ADMIN_WHATSAPP_GREETING, ORDER_STATUSES } from '../lib/constants';
import { calculateDashboardSummary, orderBalance } from '../lib/calculations';
import { enableNativePush, notifyNewOrder, playAlertSound, requestBrowserNotificationPermission, showBrowserNotification } from '../lib/notifications';
import {
  extendOwnerUnlock,
  getOwnerSession,
  loadDashboard,
  lockOwnerDashboard,
  setOwnerPin,
  signOutOwner,
  subscribeToNewOrders,
  updateCustomerNotes,
  updateNotificationSettings,
  updateOrder,
  updateProduct,
  updateSettings,
} from '../lib/repository';
import { navigate, routeHref } from '../lib/routing';
import type { Customer, DashboardData, Order, Product } from '../lib/types';
import {
  adminWhatsappHref,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatIndianMobile,
  isValidIndianMobile,
  normalizeIndianMobile,
  orderItemsSummary,
  telHref,
  todayIsoDate,
} from '../lib/utils';

type DashboardTab = 'overview' | 'orders' | 'deliveries' | 'payments' | 'customers' | 'products' | 'settings' | 'notifications' | 'more';

const TABS: Array<{ id: DashboardTab; label: string; icon: IconName }> = [
  { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
  { id: 'orders', label: 'Orders', icon: 'order' },
  { id: 'deliveries', label: 'Deliveries', icon: 'truck' },
  { id: 'payments', label: 'Payments', icon: 'payment' },
  { id: 'customers', label: 'Customers', icon: 'users' },
  { id: 'products', label: 'Wood & Prices', icon: 'wood' },
  { id: 'notifications', label: 'Notifications', icon: 'bell' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const STATUS_LABELS: Record<Order['status'], string> = {
  new: 'New', accepted: 'Accepted', preparing: 'Preparing',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', cancelled: 'Cancelled',
};

function normalizeTab(value?: string): DashboardTab {
  return TABS.some((tab) => tab.id === value) || value === 'more' ? (value as DashboardTab) : 'overview';
}

export function DashboardPage({ initialTab }: { initialTab?: string }) {
  const routeTab = normalizeTab(initialTab);
  const [tabOverride, setTabOverride] = useState<{ from: DashboardTab; tab: DashboardTab } | null>(null);
  const tab = tabOverride?.from === routeTab ? tabOverride.tab : routeTab;
  const setTab = (next: DashboardTab) => setTabOverride({ from: routeTab, tab: next });
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [drawerTab, setDrawerTab] = useState<DashboardTab | null>(null);
  const drawerOpen = drawerTab === tab;
  const closeDrawer = useCallback(() => setDrawerTab(null), []);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [unseenOrders, setUnseenOrders] = useState<Order[]>([]);
  const knownOrderIds = useRef<Set<string>>(new Set());
  const baselineReady = useRef(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 4200);
  }, []);

  const handleIncomingOrder = useCallback((order: Order, currentData: DashboardData | null) => {
    if (!baselineReady.current || knownOrderIds.current.has(order.id)) return;
    knownOrderIds.current.add(order.id);
    setUnseenOrders((current) => current.some((item) => item.id === order.id) ? current : [order, ...current]);
    const prefs = currentData?.notificationSettings;
    if (prefs?.websiteAlerts) {
      notifyNewOrder(order, { sound: prefs.sound, browser: prefs.browserNotifications });
    }
  }, []);

  const refresh = useCallback(async (announceNew = false) => {
    const next = await loadDashboard();
    if (!baselineReady.current) {
      knownOrderIds.current = new Set(next.orders.map((order) => order.id));
      baselineReady.current = true;
    } else if (announceNew) {
      next.orders
        .filter((order) => !knownOrderIds.current.has(order.id))
        .forEach((order) => handleIncomingOrder(order, next));
    } else {
      next.orders.forEach((order) => knownOrderIds.current.add(order.id));
    }
    setData(next);
    return next;
  }, [handleIncomingOrder]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const session = await getOwnerSession();
        if (!session) {
          navigate('owner');
          return;
        }
        await refresh(false);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Dashboard could not load.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [refresh]);

  useEffect(() => {
    if (!data) return;
    const unsubscribe = subscribeToNewOrders((order) => {
      handleIncomingOrder(order, data);
      void refresh(false).catch(() => undefined);
    });
    const timer = window.setInterval(() => {
      void refresh(true).catch(() => undefined);
    }, 15000);
    return () => {
      unsubscribe();
      window.clearInterval(timer);
    };
    // Re-subscribe only when notification preferences/mode change, not on every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.mode, data?.notificationSettings.websiteAlerts, data?.notificationSettings.sound, data?.notificationSettings.browserNotifications]);

  useEffect(() => {
    if (!drawerOpen) return;
    closeButtonRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeDrawer();
        menuButtonRef.current?.focus();
      }
    };
    const onClose = () => {
      closeDrawer();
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
  }, [drawerOpen, closeDrawer]);

  const goTab = (next: DashboardTab) => {
    setTab(next);
    navigate('dashboard', { tab: next });
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const markSeen = (orderId?: string) => {
    setUnseenOrders((current) => orderId ? current.filter((order) => order.id !== orderId) : []);
  };

  const logout = async () => {
    await signOutOwner();
    navigate('home');
  };

  const lock = useCallback(async () => {
    await lockOwnerDashboard().catch(() => undefined);
    navigate('owner');
  }, []);

  useEffect(() => {
    let lastActivity = Date.now();
    let lastExtend = Date.now();
    const markActivity = () => { lastActivity = Date.now(); };
    const events: Array<keyof WindowEventMap> = ['pointerdown', 'keydown', 'touchstart'];
    events.forEach((event) => window.addEventListener(event, markActivity, { passive: true }));
    const timer = window.setInterval(() => {
      const now = Date.now();
      if (now - lastActivity >= 15 * 60_000) {
        void lock();
        return;
      }
      if (now - lastExtend >= 5 * 60_000 && now - lastActivity < 5 * 60_000) {
        lastExtend = now;
        void extendOwnerUnlock().catch(() => lock());
      }
    }, 30_000);
    return () => {
      events.forEach((event) => window.removeEventListener(event, markActivity));
      window.clearInterval(timer);
    };
  }, [lock]);

  if (loading) {
    return <div className="dashboard-loading" role="status">Loading owner dashboard…</div>;
  }
  if (error || !data) {
    return (
      <section className="container page-section narrow-page">
        <div className="alert alert-error" role="alert">{error || 'Dashboard could not load.'}</div>
        <div className="button-row">
          <a className="button button-primary" href={routeHref('owner')}>Owner login</a>
          <a className="button button-secondary" href={routeHref('home')}>Customer website</a>
        </div>
      </section>
    );
  }

  const summary = calculateDashboardSummary(data.orders, todayIsoDate());
  const activeTabLabel = tab === 'more' ? 'More' : TABS.find((item) => item.id === tab)?.label ?? 'Dashboard';

  const navButtons = (className: string) => (
    <nav className={className} aria-label="Owner dashboard navigation">
      {TABS.map((item) => (
        <button
          key={item.id}
          type="button"
          className={tab === item.id ? 'active' : undefined}
          aria-current={tab === item.id ? 'page' : undefined}
          aria-label={item.label}
          onClick={() => goTab(item.id)}
        >
          <Icon name={item.icon} size={21} /><span>{item.label}</span>
          {item.id === 'orders' && unseenOrders.length > 0 && <strong className="nav-badge">{unseenOrders.length}</strong>}
        </button>
      ))}
      <a href={routeHref('home')}><Icon name="external" size={21} /><span>Customer Website</span></a>
      <button type="button" onClick={lock}><Icon name="shield" size={21} /><span>Lock dashboard</span></button>
      <button type="button" onClick={logout}><Icon name="logout" size={21} /><span>Log out</span></button>
    </nav>
  );

  return (
    <div className="dashboard-shell">
      <a className="skip-link" href="#dashboard-main">Skip to dashboard content</a>
      <aside className="dashboard-sidebar">
        <a className="brand dashboard-brand" href={routeHref('home')} aria-label="Laxman Firewood customer website">
          <span className="brand-mark"><Icon name="flame" size={25} /></span>
          <span className="brand-text"><strong>Laxman Firewood</strong><small>Owner dashboard</small></span>
        </a>
        {navButtons('sidebar-nav')}
        <div className="sidebar-account">
          <small>{data.mode === 'demo' ? 'Demo mode' : 'Signed in as'}</small>
          <strong>{data.ownerEmail}</strong>
        </div>
      </aside>

      <div className="dashboard-content-wrap">
        <header className="dashboard-topbar">
          <button
            ref={menuButtonRef}
            className="icon-button dashboard-menu-button"
            type="button"
            aria-label="Open dashboard menu"
            aria-expanded={drawerOpen}
            aria-controls="dashboard-drawer"
            onClick={() => setDrawerTab(tab)}
          >
            <Icon name="menu" />
          </button>
          <div className="dashboard-title">
            <p>Owner dashboard</p>
            <h1>{activeTabLabel}</h1>
          </div>
          <div className="dashboard-top-actions">
            <a className="button button-ghost customer-site-link" href={routeHref('home')}>Customer Website</a>
            <button className="button button-secondary lock-button" type="button" onClick={lock}>
              <Icon name="shield" size={19} /> Lock
            </button>
            <button
              className="icon-button bell-button"
              type="button"
              aria-label={`New order notifications, ${unseenOrders.length} unseen`}
              onClick={() => goTab('orders')}
            >
              <Icon name="bell" />
              {unseenOrders.length > 0 && <span className="bell-badge">{unseenOrders.length}</span>}
            </button>
          </div>
        </header>

        {data.mode === 'demo' && (
          <div className="dashboard-demo-banner" role="status">
            Demo mode: data is stored only in this browser. Connect Supabase before taking real orders.
          </div>
        )}

        {unseenOrders.length > 0 && (
          <section className="new-order-alerts" aria-live="assertive" aria-label="New order alerts">
            {unseenOrders.slice(0, 3).map((order) => (
              <article className="new-order-banner" key={order.id}>
                <div>
                  <strong>New order {order.orderCode}</strong>
                  <p>{order.shopName} • {formatIndianMobile(order.mobile)} • {orderItemsSummary(order)}</p>
                  <small>{formatDate(order.deliveryDate)} • {order.deliveryTime}</small>
                </div>
                <div className="button-row compact">
                  <button className="button button-primary" type="button" onClick={() => { setSelectedOrder(order); markSeen(order.id); }}>View order</button>
                  <button className="button button-secondary" type="button" onClick={() => markSeen(order.id)}>Mark seen</button>
                </div>
              </article>
            ))}
            {unseenOrders.length > 3 && <button className="text-link" type="button" onClick={() => markSeen()}>Mark all {unseenOrders.length} seen</button>}
          </section>
        )}

        <main id="dashboard-main" className="dashboard-main" tabIndex={-1}>
          {tab === 'overview' && (
            <Overview data={data} summary={summary} goTab={goTab} openOrder={setSelectedOrder} />
          )}
          {tab === 'orders' && (
            <OrdersSection orders={data.orders} openOrder={setSelectedOrder} title="All orders" />
          )}
          {tab === 'deliveries' && (
            <DeliveriesSection orders={data.orders} openOrder={setSelectedOrder} />
          )}
          {tab === 'payments' && (
            <PaymentsSection orders={data.orders} openOrder={setSelectedOrder} />
          )}
          {tab === 'customers' && (
            <CustomersSection
              customers={data.customers}
              onSaved={async () => { await refresh(false); showToast('Customer notes saved.'); }}
              onError={setError}
            />
          )}
          {tab === 'products' && (
            <ProductsSection
              key={JSON.stringify(data.products)}
              products={data.products}
              onSaved={async () => { await refresh(false); showToast('Wood prices saved.'); }}
              onError={setError}
            />
          )}
          {tab === 'notifications' && (
            <NotificationsSection
              key={JSON.stringify(data.notificationSettings)}
              data={data}
              onSaved={async () => { await refresh(false); showToast('Notification settings saved.'); }}
              onError={setError}
              showToast={showToast}
            />
          )}
          {tab === 'settings' && (
            <>
            <SettingsSection
              key={JSON.stringify(data.settings)}
              data={data}
              onSaved={async () => { await refresh(false); showToast('Business settings saved.'); }}
              onError={setError}
            />
            <OwnerPinSettings onError={setError} />
            </>
          )}
          {tab === 'more' && (
            <section className="dashboard-card">
              <h2>More options</h2>
              <div className="more-grid">
                {TABS.filter((item) => !['overview', 'orders', 'deliveries', 'payments', 'customers'].includes(item.id)).map((item) => (
                  <button key={item.id} type="button" className="more-card" onClick={() => goTab(item.id)}>
                    <Icon name={item.icon} size={28} /><span>{item.label}</span>
                  </button>
                ))}
                <a className="more-card" href={routeHref('home')}><Icon name="external" size={28} /><span>Customer Website</span></a>
                <button type="button" className="more-card" onClick={lock}><Icon name="shield" size={28} /><span>Lock dashboard</span></button>
                <button type="button" className="more-card" onClick={logout}><Icon name="logout" size={28} /><span>Log out</span></button>
              </div>
            </section>
          )}
        </main>
      </div>

      {drawerOpen && (
        <div className="drawer-backdrop dashboard-drawer-backdrop" onMouseDown={closeDrawer}>
          <aside
            id="dashboard-drawer"
            className="mobile-drawer dashboard-drawer"
            aria-label="Dashboard mobile navigation"
            data-overlay-open="true"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="drawer-header">
              <span className="brand">
                <span className="brand-mark"><Icon name="flame" size={24} /></span>
                <span className="brand-text"><strong>Laxman Firewood</strong><small>Owner menu</small></span>
              </span>
              <button ref={closeButtonRef} className="icon-button" type="button" aria-label="Close dashboard menu" onClick={() => { closeDrawer(); menuButtonRef.current?.focus(); }}>
                <Icon name="close" />
              </button>
            </div>
            {navButtons('drawer-nav dashboard-drawer-nav')}
          </aside>
        </div>
      )}

      <nav className="dashboard-bottom-nav" aria-label="Dashboard mobile navigation">
        {([
          ['overview', 'Dashboard', 'dashboard'],
          ['orders', 'Orders', 'order'],
          ['deliveries', 'Deliveries', 'truck'],
          ['payments', 'Payments', 'payment'],
          ['customers', 'Customers', 'users'],
          ['more', 'More', 'menu'],
        ] as Array<[DashboardTab, string, IconName]>).map(([id, label, icon]) => (
          <button
            key={id}
            type="button"
            className={tab === id ? 'active' : undefined}
            aria-current={tab === id ? 'page' : undefined}
            aria-label={label}
            onClick={() => goTab(id)}
          >
            <Icon name={icon} size={21} /><span>{label}</span>
            {id === 'orders' && unseenOrders.length > 0 && <strong className="bottom-badge">{unseenOrders.length}</strong>}
          </button>
        ))}
      </nav>

      {selectedOrder && (
        <OrderEditor
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onSaved={async () => {
            setSelectedOrder(null);
            await refresh(false);
            showToast('Order saved.');
          }}
          onError={setError}
        />
      )}
      {toast && <div className="toast" role="status">{toast}</div>}
      {error && <div className="toast toast-error" role="alert">{error}<button type="button" aria-label="Dismiss error" onClick={() => setError('')}>×</button></div>}
    </div>
  );
}

function Overview({ data, summary, goTab, openOrder }: {
  data: DashboardData;
  summary: ReturnType<typeof calculateDashboardSummary>;
  goTab: (tab: DashboardTab) => void;
  openOrder: (order: Order) => void;
}) {
  const recent = data.orders.slice(0, 6);
  return (
    <>
      <section className="metric-grid" aria-label="Business summary">
        <button type="button" className="metric-card" onClick={() => goTab('orders')}>
          <span>New orders</span><strong>{summary.newOrders}</strong><small>Waiting for confirmation</small>
        </button>
        <button type="button" className="metric-card" onClick={() => goTab('deliveries')}>
          <span>Today’s deliveries</span><strong>{summary.todayDeliveries}</strong><small>Not delivered yet</small>
        </button>
        <button type="button" className="metric-card" onClick={() => goTab('payments')}>
          <span>Pending payments</span><strong>{formatCurrency(summary.pendingAmount)}</strong><small>{summary.pendingPaymentOrders} orders</small>
        </button>
        <div className="metric-card">
          <span>Monthly sales</span><strong>{formatCurrency(summary.monthlySales)}</strong>
          <small>Collected {formatCurrency(summary.monthlyCollected)} • {summary.deliveredThisMonth} delivered</small>
        </div>
      </section>
      <section className="dashboard-card">
        <div className="card-heading"><h2>Recent orders</h2><button className="text-link" type="button" onClick={() => goTab('orders')}>View all →</button></div>
        <OrderList orders={recent} openOrder={openOrder} emptyText="No orders yet." />
      </section>
      <MessageCustomerCard />
    </>
  );
}

function OrdersSection({ orders, openOrder, title }: { orders: Order[]; openOrder: (order: Order) => void; title: string }) {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const filtered = useMemo(() => orders.filter((order) => {
    const haystack = `${order.orderCode} ${order.shopName} ${order.mobile} ${order.deliveryAddress}`.toLowerCase();
    return haystack.includes(search.trim().toLowerCase()) && (status === 'all' || order.status === status);
  }), [orders, search, status]);
  return (
    <section className="dashboard-card">
      <div className="card-heading"><h2>{title}</h2><span>{filtered.length} orders</span></div>
      <div className="filter-bar">
        <div className="field">
          <label htmlFor="order-search">Search</label>
          <input id="order-search" placeholder="Order code, shop, mobile or area" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="order-status-filter">Status</label>
          <select id="order-status-filter" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </div>
      </div>
      <OrderList orders={filtered} openOrder={openOrder} emptyText="No matching orders." />
    </section>
  );
}

function OrderList({ orders, openOrder, emptyText }: { orders: Order[]; openOrder: (order: Order) => void; emptyText: string }) {
  if (!orders.length) return <p className="empty-state">{emptyText}</p>;
  return (
    <div className="order-list" role="list">
      {orders.map((order) => (
        <article className="order-card" key={order.id} role="listitem">
          <div className="order-card-main">
            <div className="order-card-title">
              <strong>{order.orderCode} • {order.shopName}</strong>
              <span className={`status-pill status-${order.status}`}>{STATUS_LABELS[order.status]}</span>
            </div>
            <p>{orderItemsSummary(order)}</p>
            <p className="muted">{formatDate(order.deliveryDate)} • {order.deliveryTime} • {formatIndianMobile(order.mobile)}</p>
            <p className="muted">{order.deliveryAddress}</p>
            <p>
              Final: <strong>{formatCurrency(order.finalAmount)}</strong> • Received: <strong>{formatCurrency(order.amountReceived)}</strong>
              {orderBalance(order) > 0 && <> • Balance: <strong>{formatCurrency(orderBalance(order))}</strong></>}
            </p>
          </div>
          <div className="order-card-actions">
            <button className="button button-primary" type="button" onClick={() => openOrder(order)}>Open</button>
            <a className="button button-whatsapp" href={adminWhatsappHref(order.mobile)} target="_blank" rel="noreferrer">WhatsApp</a>
            <a className="button button-secondary" href={telHref(order.mobile)}>Call</a>
          </div>
        </article>
      ))}
    </div>
  );
}

function DeliveriesSection({ orders, openOrder }: { orders: Order[]; openOrder: (order: Order) => void }) {
  const today = todayIsoDate();
  const todayOrders = orders.filter((order) => order.deliveryDate === today && !['delivered', 'cancelled'].includes(order.status));
  const upcoming = orders.filter((order) => order.deliveryDate > today && !['delivered', 'cancelled'].includes(order.status))
    .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  return (
    <>
      <section className="dashboard-card">
        <div className="card-heading"><h2>Today’s deliveries</h2><span>{formatDate(today)}</span></div>
        <OrderList orders={todayOrders} openOrder={openOrder} emptyText="No pending deliveries today." />
      </section>
      <section className="dashboard-card">
        <h2>Upcoming deliveries</h2>
        <OrderList orders={upcoming} openOrder={openOrder} emptyText="No upcoming deliveries." />
      </section>
    </>
  );
}

function PaymentsSection({ orders, openOrder }: { orders: Order[]; openOrder: (order: Order) => void }) {
  const pending = orders.filter((order) => orderBalance(order) > 0);
  const total = pending.reduce((sum, order) => sum + orderBalance(order), 0);
  return (
    <section className="dashboard-card">
      <div className="card-heading"><h2>Pending payments</h2><strong>{formatCurrency(total)}</strong></div>
      <OrderList orders={pending} openOrder={openOrder} emptyText="No pending payments with a final amount set." />
    </section>
  );
}

function CustomersSection({ customers, onSaved, onError }: {
  customers: Customer[];
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [search, setSearch] = useState('');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const filtered = customers.filter((customer) =>
    `${customer.shopName} ${customer.mobile} ${customer.deliveryAddress}`.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <>
      <MessageCustomerCard />
      <section className="dashboard-card">
        <div className="card-heading"><h2>Customers</h2><span>{filtered.length}</span></div>
        <div className="field">
          <label htmlFor="customer-search">Search customers</label>
          <input id="customer-search" placeholder="Shop, mobile or area" value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
        <div className="customer-grid">
          {filtered.map((customer) => (
            <article className="customer-card" key={customer.id}>
              <h3>{customer.shopName}</h3>
              <p>{formatIndianMobile(customer.mobile)}</p>
              <p className="muted">{customer.deliveryAddress}</p>
              <p className="muted">{customer.orderCount ?? 0} orders{customer.lastOrderAt ? ` • Last ${formatDateTime(customer.lastOrderAt)}` : ''}</p>
              <div className="field">
                <label htmlFor={`customer-notes-${customer.id}`}>Owner notes</label>
                <textarea
                  id={`customer-notes-${customer.id}`}
                  rows={3}
                  value={drafts[customer.id] ?? customer.notes}
                  onChange={(event) => setDrafts({ ...drafts, [customer.id]: event.target.value })}
                />
              </div>
              <div className="button-row compact">
                <a className="button button-whatsapp" href={adminWhatsappHref(customer.mobile)} target="_blank" rel="noreferrer">WhatsApp</a>
                <a className="button button-secondary" href={telHref(customer.mobile)}>Call</a>
                <button
                  className="button button-primary"
                  type="button"
                  onClick={async () => {
                    try {
                      await updateCustomerNotes({ ...customer, notes: drafts[customer.id] ?? customer.notes });
                      await onSaved();
                    } catch (err) {
                      onError(err instanceof Error ? err.message : 'Customer notes could not save.');
                    }
                  }}
                >
                  Save notes
                </button>
              </div>
            </article>
          ))}
        </div>
        {!filtered.length && <p className="empty-state">No matching customers.</p>}
      </section>
    </>
  );
}

export function MessageCustomerCard() {
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const open = (event: FormEvent) => {
    event.preventDefault();
    if (!isValidIndianMobile(mobile)) {
      setError('Enter a valid 10-digit customer mobile number.');
      return;
    }
    setError('');
    window.open(adminWhatsappHref(normalizeIndianMobile(mobile)), '_blank', 'noopener,noreferrer');
  };
  return (
    <section className="dashboard-card">
      <h2>Message a customer on WhatsApp</h2>
      <p>Enter the customer’s mobile number. WhatsApp will open with this admin greeting ready to send:</p>
      <blockquote className="greeting-preview">{ADMIN_WHATSAPP_GREETING}</blockquote>
      <form className="inline-form" onSubmit={open}>
        <div className="field grow">
          <label htmlFor="whatsapp-customer-mobile">Customer mobile</label>
          <input id="whatsapp-customer-mobile" inputMode="tel" placeholder="10-digit mobile" value={mobile}
            onChange={(event) => setMobile(event.target.value)} aria-invalid={Boolean(error)} />
          {error && <p className="field-error">{error}</p>}
        </div>
        <button className="button button-whatsapp button-large" type="submit">Open WhatsApp</button>
      </form>
    </section>
  );
}

function ProductsSection({ products, onSaved, onError }: {
  products: Product[];
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [drafts, setDrafts] = useState<Product[]>(products);
  return (
    <section className="dashboard-card">
      <h2>Wood types and prices</h2>
      <p>Leave price blank to show “Price negotiable”. Only neem, babool and mango are sold.</p>
      <div className="settings-grid">
        {drafts.map((product, index) => (
          <article className="setting-card" key={product.slug}>
            <h3>{product.name}</h3>
            <div className="field">
              <label htmlFor={`price-${product.slug}`}>Price per kg (₹)</label>
              <input
                id={`price-${product.slug}`} inputMode="decimal" type="number" min="0" step="0.01"
                placeholder="Blank = negotiable"
                value={product.pricePerKg ?? ''}
                onChange={(event) => {
                  const value = event.target.value === '' ? null : Number(event.target.value);
                  setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, pricePerKg: value } : item));
                }}
              />
            </div>
            <div className="field">
              <label htmlFor={`price-note-${product.slug}`}>Price note</label>
              <input id={`price-note-${product.slug}`} value={product.priceNote}
                onChange={(event) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, priceNote: event.target.value } : item))} />
            </div>
            <div className="field">
              <label htmlFor={`description-${product.slug}`}>Description</label>
              <textarea id={`description-${product.slug}`} rows={3} value={product.description}
                onChange={(event) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, description: event.target.value } : item))} />
            </div>
            <label className="check-row">
              <input type="checkbox" checked={product.isActive}
                onChange={(event) => setDrafts(drafts.map((item, itemIndex) => itemIndex === index ? { ...item, isActive: event.target.checked } : item))} />
              Show on customer website
            </label>
            <button className="button button-primary button-block" type="button" onClick={async () => {
              try { await updateProduct(drafts[index]); await onSaved(); }
              catch (err) { onError(err instanceof Error ? err.message : 'Price could not save.'); }
            }}>Save {product.name}</button>
          </article>
        ))}
      </div>
    </section>
  );
}

function SettingsSection({ data, onSaved, onError }: {
  data: DashboardData;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [settings, setSettings] = useState(data.settings);
  const set = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => setSettings({ ...settings, [key]: value });
  return (
    <section className="dashboard-card">
      <h2>Business settings</h2>
      <div className="alert alert-warning">
        Production WhatsApp default is <strong>9398061959</strong>. The older Muse Space temporarily used 8919349920 for testing; do not carry the testing number into production unless you intentionally change it here.
      </div>
      <form className="form-grid two-columns" onSubmit={async (event) => {
        event.preventDefault();
        try { await updateSettings(settings); await onSaved(); }
        catch (err) { onError(err instanceof Error ? err.message : 'Settings could not save.'); }
      }}>
        <div className="field"><label htmlFor="setting-headline">Homepage headline</label>
          <input id="setting-headline" value={settings.headline} onChange={(event) => set('headline', event.target.value)} /></div>
        <div className="field"><label htmlFor="setting-area">Service area</label>
          <input id="setting-area" value={settings.serviceArea} onChange={(event) => set('serviceArea', event.target.value)} /></div>
        <div className="field"><label htmlFor="setting-call-1">Calling number 1</label>
          <input id="setting-call-1" inputMode="tel" value={settings.callNumbers[0] ?? ''}
            onChange={(event) => set('callNumbers', [event.target.value, settings.callNumbers[1] ?? ''])} /></div>
        <div className="field"><label htmlFor="setting-call-2">Calling number 2</label>
          <input id="setting-call-2" inputMode="tel" value={settings.callNumbers[1] ?? ''}
            onChange={(event) => set('callNumbers', [settings.callNumbers[0] ?? '', event.target.value])} /></div>
        <div className="field"><label htmlFor="setting-whatsapp">WhatsApp number</label>
          <input id="setting-whatsapp" inputMode="tel" value={settings.whatsappNumber} onChange={(event) => set('whatsappNumber', event.target.value)} /></div>
        <div className="field"><label htmlFor="setting-email">Support email</label>
          <input id="setting-email" type="email" placeholder="Needed before store launch" value={settings.supportEmail} onChange={(event) => set('supportEmail', event.target.value)} /></div>
        <div className="field"><label htmlFor="setting-legal">Legal business name</label>
          <input id="setting-legal" placeholder="Needed before store launch" value={settings.legalName} onChange={(event) => set('legalName', event.target.value)} /></div>
        <div className="field"><label htmlFor="setting-address">Business address</label>
          <input id="setting-address" placeholder="Needed before store launch" value={settings.businessAddress} onChange={(event) => set('businessAddress', event.target.value)} /></div>
        <div className="field span-two"><label htmlFor="setting-note">Order note</label>
          <textarea id="setting-note" rows={3} value={settings.orderNote} onChange={(event) => set('orderNote', event.target.value)} /></div>
        <div className="span-two"><button className="button button-primary button-large" type="submit">Save settings</button></div>
      </form>
    </section>
  );
}


function OwnerPinSettings({ onError }: { onError: (message: string) => void }) {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [saving, setSaving] = useState(false);
  return (
    <section className="dashboard-card">
      <h2>Owner PIN security</h2>
      <p>
        Dashboard locks on refresh, app restart, returning to the customer website,
        manual Lock, and after 15 minutes without use. Changing PIN locks the dashboard immediately.
      </p>
      <form className="form-grid two-columns" onSubmit={async (event) => {
        event.preventDefault();
        if (newPin !== confirmPin) {
          onError('New PIN and confirm PIN do not match.');
          return;
        }
        setSaving(true);
        try {
          await setOwnerPin(newPin, currentPin);
          navigate('owner');
        } catch (err) {
          onError(err instanceof Error ? err.message : 'PIN could not be changed.');
        } finally {
          setSaving(false);
        }
      }}>
        <div className="field"><label htmlFor="current-owner-pin">Current PIN</label>
          <input id="current-owner-pin" type="password" inputMode="numeric" maxLength={8} value={currentPin}
            onChange={(event) => setCurrentPin(event.target.value.replace(/\D/g, '').slice(0, 8))} required /></div>
        <div className="field"><label htmlFor="change-new-pin">New PIN</label>
          <input id="change-new-pin" type="password" inputMode="numeric" maxLength={8} value={newPin}
            onChange={(event) => setNewPin(event.target.value.replace(/\D/g, '').slice(0, 8))} required /></div>
        <div className="field"><label htmlFor="change-confirm-pin">Confirm new PIN</label>
          <input id="change-confirm-pin" type="password" inputMode="numeric" maxLength={8} value={confirmPin}
            onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, '').slice(0, 8))} required /></div>
        <div className="field"><label>Forgot PIN?</label>
          <p className="muted">PIN cannot be bypassed in the app. Owner identity must be verified and PIN reset by the Supabase administrator.</p></div>
        <div className="span-two">
          <button className="button button-primary button-large" type="submit" disabled={saving}>
            {saving ? 'Changing PIN…' : 'Change PIN and lock'}
          </button>
        </div>
      </form>
    </section>
  );
}

function NotificationsSection({ data, onSaved, onError, showToast }: {
  data: DashboardData;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
  showToast: (message: string) => void;
}) {
  const [settings, setSettings] = useState(data.notificationSettings);
  const [permission, setPermission] = useState<string>('Notification' in window ? Notification.permission : 'unsupported');
  const set = <K extends keyof typeof settings>(key: K, value: (typeof settings)[K]) => setSettings({ ...settings, [key]: value });

  const save = async () => {
    try { await updateNotificationSettings(settings); await onSaved(); }
    catch (err) { onError(err instanceof Error ? err.message : 'Notification settings could not save.'); }
  };

  return (
    <section className="dashboard-card">
      <h2>Order notifications</h2>
      <p>Website alerts check in real time and also poll every 15 seconds while the dashboard is open.</p>
      <div className="toggle-list">
        <label className="check-row"><input type="checkbox" checked={settings.websiteAlerts} onChange={(event) => set('websiteAlerts', event.target.checked)} /> Website/dashboard alerts</label>
        <label className="check-row"><input type="checkbox" checked={settings.sound} onChange={(event) => set('sound', event.target.checked)} /> Alert sound</label>
        <label className="check-row"><input type="checkbox" checked={settings.browserNotifications} onChange={(event) => set('browserNotifications', event.target.checked)} /> Browser notifications</label>
        <label className="check-row"><input type="checkbox" checked={settings.pushAlerts} onChange={(event) => set('pushAlerts', event.target.checked)} /> Android/iOS push alerts <small>(setup pending until FCM/APNs credentials are added)</small></label>
        <label className="check-row"><input type="checkbox" checked={settings.smsAlerts} onChange={(event) => set('smsAlerts', event.target.checked)} /> SMS alerts <small>(setup pending — messaging provider required)</small></label>
        <label className="check-row"><input type="checkbox" checked={settings.whatsappAlerts} onChange={(event) => set('whatsappAlerts', event.target.checked)} /> WhatsApp alerts <small>(setup pending — approved template/provider required)</small></label>
      </div>
      <div className="field">
        <label htmlFor="alert-numbers">Admin alert mobile numbers</label>
        <input id="alert-numbers" value={settings.alertMobileNumbers.join(', ')}
          onChange={(event) => set('alertMobileNumbers', event.target.value.split(',').map((value) => normalizeIndianMobile(value)).filter(Boolean))} />
        <small>Comma-separated. SMS/WhatsApp will not send until provider setup is complete.</small>
      </div>
      <div className="button-row">
        <button className="button button-primary" type="button" onClick={save}>Save notification settings</button>
        <button className="button button-secondary" type="button" onClick={async () => {
          const result = await requestBrowserNotificationPermission();
          setPermission(result);
          if (result === 'granted') {
            set('browserNotifications', true);
            showToast('Browser notifications allowed. Save settings to keep them on.');
          } else {
            onError(result === 'unsupported' ? 'Browser notifications are not supported here.' : 'Browser notification permission was not granted.');
          }
        }}>Enable browser notifications</button>
        <button className="button button-secondary" type="button" onClick={() => {
          if (settings.sound) playAlertSound();
          const shown = showBrowserNotification('Laxman Firewood test', 'Test website notification FW-TEST. This is not a real order.');
          showToast(shown ? 'Test browser notification sent.' : 'Test alert shown in dashboard. Enable browser notifications for a pop-up.');
        }}>Send test website notification</button>
        <button className="button button-secondary" type="button" onClick={async () => {
          try {
            await enableNativePush();
            set('pushAlerts', true);
            showToast('This device is registered for push. Save settings; server FCM/APNs credentials are still required before sends work.');
          } catch (err) {
            onError(err instanceof Error ? err.message : 'Push setup is pending.');
          }
        }}>Enable app push on this device</button>
      </div>
      <p className="muted">Browser permission: {permission}. Push/SMS/WhatsApp are clearly setup-pending; the system records outbox items and never claims they were sent without provider confirmation.</p>
    </section>
  );
}

function OrderEditor({ order, onClose, onSaved, onError }: {
  order: Order;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState<Order>(order);
  const [saving, setSaving] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    const onOverlayClose = () => onClose();
    document.addEventListener('keydown', onKey);
    document.addEventListener('lf:close-overlay', onOverlayClose);
    document.body.classList.add('overlay-open');
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('lf:close-overlay', onOverlayClose);
      document.body.classList.remove('overlay-open');
    };
  }, [onClose]);

  const set = <K extends keyof Order>(key: K, value: Order[K]) => setDraft({ ...draft, [key]: value });
  const numberOrNull = (value: string) => value === '' ? null : Number(value);

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <section
        className="order-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="order-dialog-title"
        data-overlay-open="true"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="dialog-header">
          <div>
            <p className="eyebrow">{draft.orderCode}</p>
            <h2 id="order-dialog-title">{draft.shopName}</h2>
          </div>
          <button ref={closeRef} className="icon-button" type="button" aria-label="Close order" onClick={onClose}><Icon name="close" /></button>
        </div>
        <div className="dialog-body">
          <dl className="detail-list">
            <div><dt>Mobile</dt><dd>{formatIndianMobile(draft.mobile)}</dd></div>
            <div><dt>Address</dt><dd>{draft.deliveryAddress}</dd></div>
            <div><dt>Wood</dt><dd>{orderItemsSummary(draft)}</dd></div>
            <div><dt>Customer notes</dt><dd>{draft.customerNotes || '—'}</dd></div>
            <div><dt>Preferred payment</dt><dd>{draft.preferredPayment || '—'}</dd></div>
            <div><dt>Repeat</dt><dd>{draft.repeatOrder || '—'}</dd></div>
            <div><dt>Source</dt><dd>{draft.source}</dd></div>
            <div><dt>Placed</dt><dd>{formatDateTime(draft.createdAt)}</dd></div>
          </dl>
          <div className="button-row">
            <a className="button button-whatsapp" href={adminWhatsappHref(draft.mobile)} target="_blank" rel="noreferrer">WhatsApp customer</a>
            <a className="button button-secondary" href={telHref(draft.mobile)}>Call customer</a>
          </div>
          <form className="form-grid two-columns" onSubmit={async (event) => {
            event.preventDefault();
            setSaving(true);
            try { await updateOrder(draft); await onSaved(); }
            catch (err) { onError(err instanceof Error ? err.message : 'Order could not save.'); }
            finally { setSaving(false); }
          }}>
            <div className="field"><label htmlFor="edit-status">Order status</label>
              <select id="edit-status" value={draft.status} onChange={(event) => set('status', event.target.value as Order['status'])}>
                {ORDER_STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select></div>
            <div className="field"><label htmlFor="edit-delivery-date">Delivery date</label>
              <input id="edit-delivery-date" type="date" value={draft.deliveryDate} onChange={(event) => set('deliveryDate', event.target.value)} /></div>
            <div className="field span-two"><label htmlFor="edit-delivery-time">Delivery time</label>
              <input id="edit-delivery-time" value={draft.deliveryTime} onChange={(event) => set('deliveryTime', event.target.value)} /></div>
            <div className="field"><label htmlFor="edit-final-amount">Final agreed amount (₹)</label>
              <input id="edit-final-amount" type="number" min="0" step="0.01" value={draft.finalAmount ?? ''}
                onChange={(event) => set('finalAmount', numberOrNull(event.target.value))} /></div>
            <div className="field"><label htmlFor="edit-amount-received">Amount received (₹)</label>
              <input id="edit-amount-received" type="number" min="0" step="0.01" value={draft.amountReceived}
                onChange={(event) => set('amountReceived', Number(event.target.value) || 0)} /></div>
            <div className="field"><label htmlFor="edit-payment-status">Payment status</label>
              <select id="edit-payment-status" value={draft.paymentStatus} onChange={(event) => set('paymentStatus', event.target.value as Order['paymentStatus'])}>
                <option value="pending">Pending</option><option value="partial">Partial</option>
                <option value="paid">Paid</option><option value="not_applicable">Not applicable</option>
              </select></div>
            <div className="field"><label htmlFor="edit-payment-method">Payment method</label>
              <select id="edit-payment-method" value={draft.paymentMethod} onChange={(event) => set('paymentMethod', event.target.value as Order['paymentMethod'])}>
                <option value="">Not set</option><option value="cash">Cash</option><option value="upi">UPI</option>
                <option value="bank_transfer">Bank transfer</option><option value="credit">Credit</option><option value="other">Other</option>
              </select></div>
            <div className="field"><label htmlFor="edit-actual-weight">Actual weighbridge weight (kg)</label>
              <input id="edit-actual-weight" type="number" min="0" step="0.01" value={draft.actualWeightKg ?? ''}
                onChange={(event) => set('actualWeightKg', numberOrNull(event.target.value))} /></div>
            <div className="field"><label>Balance</label><output className="readonly-output">{formatCurrency(orderBalance(draft))}</output></div>
            <div className="field span-two"><label htmlFor="edit-owner-notes">Owner notes</label>
              <textarea id="edit-owner-notes" rows={3} value={draft.ownerNotes} onChange={(event) => set('ownerNotes', event.target.value)} /></div>
            <div className="dialog-actions span-two">
              <button className="button button-secondary" type="button" onClick={onClose}>Cancel</button>
              <button className="button button-primary button-large" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save order'}</button>
            </div>
          </form>
        </div>
      </section>
    </div>
  );
}
