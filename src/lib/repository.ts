import { DEFAULT_NOTIFICATION_SETTINGS, DEFAULT_PRODUCTS, DEFAULT_SETTINGS } from './constants';
import { createOwnerClient, isSupabaseConfigured, supabase } from './supabase';
import { clearOwnerUnlock, getOwnerUnlockToken, setOwnerUnlock } from './ownerLock';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  BusinessSettings,
  Customer,
  DashboardData,
  NotificationSettings,
  Order,
  OrderItem,
  PlaceOrderInput,
  Product,
  TrackedOrder,
} from './types';
import { findQuantityRange, normalizeIndianMobile, todayIsoDate } from './utils';
import { canViewTrackedOrder, validatePlaceOrder } from './validation';

type Row = Record<string, unknown>;

const DEMO_KEYS = {
  products: 'lf-demo-products-v1',
  settings: 'lf-demo-settings-v1',
  orders: 'lf-demo-orders-v1',
  customers: 'lf-demo-customers-v1',
  notifications: 'lf-demo-notification-settings-v1',
  owner: 'lf-demo-owner-v1',
};

let ownerClient: SupabaseClient | null = null;
let demoAuthenticated = false;
let demoPin = '1234';

function requireOwnerClient(): SupabaseClient {
  if (!ownerClient || !getOwnerUnlockToken()) {
    throw new Error('Dashboard is locked. Enter your owner PIN again.');
  }
  return ownerClient;
}

function readLocal<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocal<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function asNullableNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function mapProduct(row: Row): Product {
  return {
    id: asString(row.id),
    slug: asString(row.slug) as Product['slug'],
    name: asString(row.name),
    description: asString(row.description),
    pricePerKg: asNullableNumber(row.price_per_kg),
    priceNote: asString(row.price_note, 'Price negotiable'),
    isActive: row.is_active !== false,
    sortOrder: asNumber(row.sort_order, 99),
  };
}

function mapSettings(row: Row | null): BusinessSettings {
  if (!row) return DEFAULT_SETTINGS;
  const callNumbers = Array.isArray(row.call_numbers)
    ? row.call_numbers.filter((value): value is string => typeof value === 'string')
    : DEFAULT_SETTINGS.callNumbers;
  return {
    businessName: asString(row.business_name, DEFAULT_SETTINGS.businessName),
    headline: asString(row.headline, DEFAULT_SETTINGS.headline),
    serviceArea: asString(row.service_area, DEFAULT_SETTINGS.serviceArea),
    callNumbers: callNumbers.length ? callNumbers : DEFAULT_SETTINGS.callNumbers,
    whatsappNumber: asString(row.whatsapp_number, DEFAULT_SETTINGS.whatsappNumber),
    supportEmail: asString(row.support_email),
    businessAddress: asString(row.business_address),
    legalName: asString(row.legal_name),
    orderNote: asString(row.order_note, DEFAULT_SETTINGS.orderNote),
  };
}

function mapOrderItem(row: Row): OrderItem {
  return {
    id: asString(row.id),
    productSlug: asString(row.product_slug) as OrderItem['productSlug'],
    productName: asString(row.product_name),
    quantityRange: asString(row.quantity_range_label),
    minKg: asNumber(row.min_kg),
    maxKg: asNumber(row.max_kg),
  };
}

function mapOrder(row: Row): Order {
  const rawItems = Array.isArray(row.order_items) ? row.order_items : [];
  return {
    id: asString(row.id),
    orderCode: asString(row.order_code),
    customerId: asString(row.customer_id) || undefined,
    shopName: asString(row.shop_name),
    mobile: asString(row.mobile),
    deliveryAddress: asString(row.delivery_address),
    deliveryDate: asString(row.delivery_date),
    deliveryTime: asString(row.delivery_time),
    status: asString(row.status, 'new') as Order['status'],
    paymentStatus: asString(row.payment_status, 'pending') as Order['paymentStatus'],
    paymentMethod: asString(row.payment_method) as Order['paymentMethod'],
    finalAmount: asNullableNumber(row.final_amount),
    amountReceived: asNumber(row.amount_received),
    actualWeightKg: asNullableNumber(row.actual_weight_kg),
    customerNotes: asString(row.customer_notes),
    ownerNotes: asString(row.owner_notes),
    preferredPayment: asString(row.preferred_payment),
    repeatOrder: asString(row.repeat_order),
    source: asString(row.source, 'web') as Order['source'],
    items: rawItems.map((item) => mapOrderItem(item as Row)),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function mapCustomer(row: Row): Customer {
  return {
    id: asString(row.id),
    shopName: asString(row.shop_name),
    mobile: asString(row.mobile),
    deliveryAddress: asString(row.delivery_address),
    notes: asString(row.owner_notes),
    repeatOrder: asString(row.repeat_order),
    createdAt: asString(row.created_at),
    updatedAt: asString(row.updated_at),
  };
}

function mapNotificationSettings(row: Row | null): NotificationSettings {
  if (!row) return DEFAULT_NOTIFICATION_SETTINGS;
  const numbers = Array.isArray(row.alert_mobile_numbers)
    ? row.alert_mobile_numbers.filter((value): value is string => typeof value === 'string')
    : DEFAULT_NOTIFICATION_SETTINGS.alertMobileNumbers;
  return {
    websiteAlerts: row.website_alerts !== false,
    sound: row.sound_enabled === true,
    browserNotifications: row.browser_notifications_enabled === true,
    pushAlerts: row.push_alerts_enabled === true,
    smsAlerts: row.sms_alerts_enabled === true,
    whatsappAlerts: row.whatsapp_alerts_enabled === true,
    alertMobileNumbers: numbers,
  };
}

function demoOrders(): Order[] {
  const existing = readLocal<Order[] | null>(DEMO_KEYS.orders, null);
  if (existing) return existing;
  const today = todayIsoDate();
  const tomorrow = new Date(`${today}T12:00:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);
  const now = new Date().toISOString();
  const seeded: Order[] = [
    {
      id: 'demo-order-1', orderCode: 'FW-1001', customerId: 'demo-customer-1',
      shopName: 'Demo Hotel', mobile: '9876543210', deliveryAddress: 'Demo address, Hyderabad',
      deliveryDate: today, deliveryTime: 'Morning (7 AM - 11 AM)', status: 'new',
      paymentStatus: 'pending', paymentMethod: '', finalAmount: null, amountReceived: 0,
      actualWeightKg: null, customerNotes: 'Demo order only', ownerNotes: '',
      preferredPayment: 'Cash on delivery', repeatOrder: 'Weekly', source: 'web',
      items: [{ productSlug: 'neem', productName: 'Neem wood', quantityRange: '500-600 kg', minKg: 500, maxKg: 600 }],
      createdAt: now, updatedAt: now,
    },
    {
      id: 'demo-order-2', orderCode: 'FW-1002', customerId: 'demo-customer-2',
      shopName: 'Demo Bakery', mobile: '9123456780', deliveryAddress: 'Demo bakery address, Hyderabad',
      deliveryDate: tomorrowIso, deliveryTime: 'Afternoon (11 AM - 3 PM)', status: 'accepted',
      paymentStatus: 'partial', paymentMethod: 'upi', finalAmount: 12000, amountReceived: 5000,
      actualWeightKg: null, customerNotes: '', ownerNotes: 'Demo data',
      preferredPayment: 'UPI', repeatOrder: 'Every 15 days', source: 'android',
      items: [{ productSlug: 'babool', productName: 'Babool wood', quantityRange: '1000-1100 kg', minKg: 1000, maxKg: 1100 }],
      createdAt: now, updatedAt: now,
    },
  ];
  writeLocal(DEMO_KEYS.orders, seeded);
  return seeded;
}

function demoCustomers(): Customer[] {
  const existing = readLocal<Customer[] | null>(DEMO_KEYS.customers, null);
  if (existing) return existing;
  const now = new Date().toISOString();
  const seeded: Customer[] = [
    { id: 'demo-customer-1', shopName: 'Demo Hotel', mobile: '9876543210', deliveryAddress: 'Demo address, Hyderabad', notes: '', repeatOrder: 'Weekly', createdAt: now, updatedAt: now },
    { id: 'demo-customer-2', shopName: 'Demo Bakery', mobile: '9123456780', deliveryAddress: 'Demo bakery address, Hyderabad', notes: '', repeatOrder: 'Every 15 days', createdAt: now, updatedAt: now },
  ];
  writeLocal(DEMO_KEYS.customers, seeded);
  return seeded;
}

export async function loadPublicData(): Promise<{ products: Product[]; settings: BusinessSettings; mode: 'supabase' | 'demo' }> {
  if (!supabase) {
    return {
      products: readLocal(DEMO_KEYS.products, DEFAULT_PRODUCTS).filter((product) => product.isActive),
      settings: readLocal(DEMO_KEYS.settings, DEFAULT_SETTINGS),
      mode: 'demo',
    };
  }
  const [productsResult, settingsResult] = await Promise.all([
    supabase.from('products').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  if (productsResult.error) throw new Error(productsResult.error.message);
  if (settingsResult.error) throw new Error(settingsResult.error.message);
  return {
    products: (productsResult.data ?? []).map((row) => mapProduct(row as Row)),
    settings: mapSettings(settingsResult.data as Row | null),
    mode: 'supabase',
  };
}

export async function placeOrder(input: PlaceOrderInput): Promise<{ orderCode: string; status: string }> {
  const validation = validatePlaceOrder(input);
  if (!validation.valid || !validation.normalized) {
    throw new Error(Object.values(validation.errors)[0] ?? 'Please check the order form.');
  }
  const normalized = validation.normalized;

  if (supabase) {
    const { data, error } = await supabase.functions.invoke('place-order', { body: normalized });
    if (error) throw new Error(error.message || 'Order could not be placed. Please call us.');
    const result = data as { orderCode?: string; status?: string; error?: string } | null;
    if (!result?.orderCode) throw new Error(result?.error || 'Order could not be placed. Please call us.');
    return { orderCode: result.orderCode, status: result.status ?? 'new' };
  }

  const orders = demoOrders();
  const existing = orders.find((order) => order.id === normalized.idempotencyKey);
  if (existing) return { orderCode: existing.orderCode, status: existing.status };
  const products = readLocal(DEMO_KEYS.products, DEFAULT_PRODUCTS);
  const nextNumber = Math.max(1000, ...orders.map((order) => Number(order.orderCode.replace(/\D/g, '')) || 1000)) + 1;
  const now = new Date().toISOString();
  const customerId = `demo-customer-${normalized.mobile}`;
  const order: Order = {
    id: normalized.idempotencyKey,
    orderCode: `FW-${nextNumber}`,
    customerId,
    shopName: normalized.shopName,
    mobile: normalized.mobile,
    deliveryAddress: normalized.deliveryAddress,
    deliveryDate: normalized.deliveryDate,
    deliveryTime: normalized.deliveryTime,
    status: 'new',
    paymentStatus: 'pending',
    paymentMethod: '',
    finalAmount: null,
    amountReceived: 0,
    actualWeightKg: null,
    customerNotes: normalized.notes,
    ownerNotes: '',
    preferredPayment: normalized.preferredPayment,
    repeatOrder: normalized.repeatOrder,
    source: normalized.source,
    items: normalized.items.map((item) => {
      const range = findQuantityRange(item.quantityRange);
      const product = products.find((candidate) => candidate.slug === item.productSlug);
      return {
        productSlug: item.productSlug,
        productName: product?.name ?? item.productSlug,
        quantityRange: item.quantityRange,
        minKg: range?.minKg ?? 0,
        maxKg: range?.maxKg ?? 0,
      };
    }),
    createdAt: now,
    updatedAt: now,
  };
  writeLocal(DEMO_KEYS.orders, [order, ...orders]);
  const customers = demoCustomers();
  const existingCustomer = customers.find((customer) => customer.mobile === normalized.mobile);
  if (existingCustomer) {
    writeLocal(DEMO_KEYS.customers, customers.map((customer) => customer.id === existingCustomer.id
      ? { ...customer, shopName: normalized.shopName, deliveryAddress: normalized.deliveryAddress, repeatOrder: normalized.repeatOrder, updatedAt: now }
      : customer));
  } else {
    writeLocal(DEMO_KEYS.customers, [{
      id: customerId, shopName: normalized.shopName, mobile: normalized.mobile,
      deliveryAddress: normalized.deliveryAddress, notes: '', repeatOrder: normalized.repeatOrder,
      createdAt: now, updatedAt: now,
    }, ...customers]);
  }
  window.dispatchEvent(new CustomEvent('lf:new-order', { detail: order }));
  return { orderCode: order.orderCode, status: order.status };
}

export async function trackOrder(orderCode: string, mobile: string): Promise<TrackedOrder> {
  const normalizedCode = orderCode.trim().toUpperCase();
  const normalizedMobile = normalizeIndianMobile(mobile);
  if (supabase) {
    const { data, error } = await supabase.functions.invoke('track-order', {
      body: { orderCode: normalizedCode, mobile: normalizedMobile },
    });
    if (error) throw new Error('Order not found. Check the order code and mobile number.');
    const result = data as { order?: TrackedOrder; error?: string } | null;
    if (!result?.order) throw new Error(result?.error || 'Order not found. Check the order code and mobile number.');
    return result.order;
  }
  const order = demoOrders().find((candidate) => candidate.orderCode === normalizedCode);
  if (!order || !canViewTrackedOrder(order.mobile, normalizedMobile)) {
    throw new Error('Order not found. Check the order code and mobile number.');
  }
  return {
    orderCode: order.orderCode,
    shopName: order.shopName,
    status: order.status,
    deliveryDate: order.deliveryDate,
    deliveryTime: order.deliveryTime,
    items: order.items,
    finalAmount: order.finalAmount,
    amountReceived: order.amountReceived,
    paymentStatus: order.paymentStatus,
    actualWeightKg: order.actualWeightKg,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

export async function requestDataDeletion(input: { name: string; mobile: string; email: string; details: string }): Promise<void> {
  if (!supabase) {
    const requests = readLocal<unknown[]>('lf-demo-deletion-requests', []);
    writeLocal('lf-demo-deletion-requests', [{ ...input, createdAt: new Date().toISOString() }, ...requests]);
    return;
  }
  const { error } = await supabase.functions.invoke('request-data-deletion', { body: input });
  if (error) throw new Error(error.message || 'Request could not be sent. Please contact support.');
}

export async function getOwnerSession(): Promise<{ email: string; mode: 'supabase' | 'demo' } | null> {
  if (!supabase) {
    return demoAuthenticated ? { email: 'demo-owner@local', mode: 'demo' } : null;
  }
  const { data } = await supabase.auth.getSession();
  return data.session?.user?.email ? { email: data.session.user.email, mode: 'supabase' } : null;
}

export async function signInOwner(email: string, password: string): Promise<void> {
  if (!supabase) {
    if (!email.trim() || password.length < 4) throw new Error('Enter demo email and any password of 4+ characters.');
    demoAuthenticated = true;
    return;
  }
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
}

export async function signOutOwner(): Promise<void> {
  await lockOwnerDashboard().catch(() => undefined);
  demoAuthenticated = false;
  if (supabase) await supabase.auth.signOut();
}

export interface OwnerPinStatus {
  pinSet: boolean;
  lockedUntil: string | null;
}

export async function getOwnerPinStatus(): Promise<OwnerPinStatus> {
  if (!supabase) return { pinSet: true, lockedUntil: null };
  const { data, error } = await supabase.functions.invoke('owner-pin', { body: { action: 'status' } });
  if (error) throw new Error(error.message || 'PIN status could not load.');
  return data as OwnerPinStatus;
}

export async function setOwnerPin(newPin: string, currentPin?: string): Promise<void> {
  if (!/^\d{4,8}$/.test(newPin)) throw new Error('PIN must be 4 to 8 digits.');
  if (['0000', '1111', '1234', '4321', '123456', '654321'].includes(newPin) && supabase) {
    throw new Error('Choose a less predictable PIN.');
  }
  if (!supabase) {
    if (currentPin && currentPin !== demoPin) throw new Error('Current PIN is incorrect.');
    demoPin = newPin;
    await lockOwnerDashboard();
    return;
  }
  const { data, error } = await supabase.functions.invoke('owner-pin', {
    body: { action: 'set', newPin, currentPin },
  });
  if (error) throw new Error((data as { error?: string } | null)?.error || error.message || 'PIN could not be saved.');
  if (!(data as { ok?: boolean })?.ok) throw new Error((data as { error?: string })?.error || 'PIN could not be saved.');
  ownerClient = null;
  clearOwnerUnlock();
}

export async function verifyOwnerPin(pin: string): Promise<void> {
  if (!/^\d{4,8}$/.test(pin)) throw new Error('Enter your 4 to 8 digit PIN.');
  if (!supabase) {
    if (!demoAuthenticated) throw new Error('Sign in as owner first.');
    if (pin !== demoPin) throw new Error('Incorrect PIN');
    setOwnerUnlock('demo-unlock-token');
    return;
  }
  const { data, error } = await supabase.functions.invoke('owner-pin', {
    body: { action: 'verify', pin },
  });
  const result = data as { ok?: boolean; error?: string; unlockToken?: string; expiresAt?: string } | null;
  if (error || !result?.ok || !result.unlockToken) {
    throw new Error(result?.error || error?.message || 'Incorrect PIN');
  }
  ownerClient = createOwnerClient(result.unlockToken);
  setOwnerUnlock(result.unlockToken, result.expiresAt);
}

export async function extendOwnerUnlock(): Promise<void> {
  const token = getOwnerUnlockToken();
  if (!token || !supabase) return;
  const { data, error } = await supabase.functions.invoke('owner-pin', {
    body: { action: 'extend', unlockToken: token },
  });
  const result = data as { ok?: boolean; expiresAt?: string; error?: string } | null;
  if (error || !result?.ok) {
    ownerClient = null;
    clearOwnerUnlock();
    throw new Error(result?.error || 'Dashboard is locked. Enter PIN again.');
  }
  setOwnerUnlock(token, result.expiresAt);
}

export async function lockOwnerDashboard(): Promise<void> {
  const token = getOwnerUnlockToken();
  ownerClient = null;
  clearOwnerUnlock();
  if (supabase && token) {
    await supabase.functions.invoke('owner-pin', {
      body: { action: 'lock', unlockToken: token },
    });
  }
}

export async function loadDashboard(): Promise<DashboardData> {
  if (!supabase) {
    const orders = demoOrders();
    const customers = demoCustomers().map((customer) => ({
      ...customer,
      orderCount: orders.filter((order) => order.mobile === customer.mobile).length,
      lastOrderAt: orders.filter((order) => order.mobile === customer.mobile).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt,
    }));
    return {
      orders,
      customers,
      products: readLocal(DEMO_KEYS.products, DEFAULT_PRODUCTS),
      settings: readLocal(DEMO_KEYS.settings, DEFAULT_SETTINGS),
      notificationSettings: readLocal(DEMO_KEYS.notifications, DEFAULT_NOTIFICATION_SETTINGS),
      mode: 'demo',
      ownerEmail: 'demo-owner@local',
    };
  }

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) throw new Error('Please sign in again.');
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role,display_name')
    .eq('id', userData.user.id)
    .maybeSingle();
  if (profileError) throw new Error(profileError.message);
  if (!profile || !['owner', 'admin', 'staff'].includes(asString((profile as Row).role))) {
    throw new Error('This account is not approved as an owner. Add its profile role in Supabase first.');
  }

  const client = requireOwnerClient();
  const [ordersResult, customersResult, productsResult, settingsResult, notificationsResult] = await Promise.all([
    client.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(500),
    client.from('customers').select('*').order('updated_at', { ascending: false }).limit(500),
    client.from('products').select('*').order('sort_order'),
    client.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    client.from('owner_notification_settings').select('*').eq('id', 1).maybeSingle(),
  ]);
  for (const result of [ordersResult, customersResult, productsResult, settingsResult, notificationsResult]) {
    if (result.error) throw new Error(result.error.message);
  }
  const orders = (ordersResult.data ?? []).map((row) => mapOrder(row as Row));
  const customers = (customersResult.data ?? []).map((row) => {
    const customer = mapCustomer(row as Row);
    const customerOrders = orders.filter((order) => order.mobile === customer.mobile);
    return {
      ...customer,
      orderCount: customerOrders.length,
      lastOrderAt: customerOrders.sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.createdAt,
    };
  });
  return {
    orders,
    customers,
    products: (productsResult.data ?? []).map((row) => mapProduct(row as Row)),
    settings: mapSettings(settingsResult.data as Row | null),
    notificationSettings: mapNotificationSettings(notificationsResult.data as Row | null),
    mode: 'supabase',
    ownerEmail: userData.user.email ?? '',
  };
}

export async function updateOrder(order: Order): Promise<void> {
  const updated = { ...order, updatedAt: new Date().toISOString() };
  if (!supabase) {
    writeLocal(DEMO_KEYS.orders, demoOrders().map((candidate) => candidate.id === order.id ? updated : candidate));
    return;
  }
  const { error } = await requireOwnerClient().from('orders').update({
    status: order.status,
    payment_status: order.paymentStatus,
    payment_method: order.paymentMethod || null,
    final_amount: order.finalAmount,
    amount_received: order.amountReceived,
    actual_weight_kg: order.actualWeightKg,
    owner_notes: order.ownerNotes,
    delivery_date: order.deliveryDate,
    delivery_time: order.deliveryTime,
  }).eq('id', order.id);
  if (error) throw new Error(error.message);
}

export async function updateProduct(product: Product): Promise<void> {
  if (!supabase) {
    const products = readLocal(DEMO_KEYS.products, DEFAULT_PRODUCTS);
    writeLocal(DEMO_KEYS.products, products.map((candidate) => candidate.slug === product.slug ? product : candidate));
    return;
  }
  const { error } = await requireOwnerClient().from('products').update({
    name: product.name,
    description: product.description,
    price_per_kg: product.pricePerKg,
    price_note: product.priceNote,
    is_active: product.isActive,
  }).eq('id', product.id);
  if (error) throw new Error(error.message);
}

export async function updateSettings(settings: BusinessSettings): Promise<void> {
  if (!supabase) {
    writeLocal(DEMO_KEYS.settings, settings);
    return;
  }
  const { error } = await requireOwnerClient().from('business_settings').update({
    business_name: settings.businessName,
    headline: settings.headline,
    service_area: settings.serviceArea,
    call_numbers: settings.callNumbers,
    whatsapp_number: settings.whatsappNumber,
    support_email: settings.supportEmail || null,
    business_address: settings.businessAddress || null,
    legal_name: settings.legalName || null,
    order_note: settings.orderNote,
  }).eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function updateNotificationSettings(settings: NotificationSettings): Promise<void> {
  if (!supabase) {
    writeLocal(DEMO_KEYS.notifications, settings);
    return;
  }
  const { error } = await requireOwnerClient().from('owner_notification_settings').update({
    website_alerts: settings.websiteAlerts,
    sound_enabled: settings.sound,
    browser_notifications_enabled: settings.browserNotifications,
    push_alerts_enabled: settings.pushAlerts,
    sms_alerts_enabled: settings.smsAlerts,
    whatsapp_alerts_enabled: settings.whatsappAlerts,
    alert_mobile_numbers: settings.alertMobileNumbers,
  }).eq('id', 1);
  if (error) throw new Error(error.message);
}

export async function updateCustomerNotes(customer: Customer): Promise<void> {
  if (!supabase) {
    writeLocal(DEMO_KEYS.customers, demoCustomers().map((candidate) => candidate.id === customer.id ? customer : candidate));
    return;
  }
  const { error } = await requireOwnerClient().from('customers').update({
    owner_notes: customer.notes,
    repeat_order: customer.repeatOrder,
  }).eq('id', customer.id);
  if (error) throw new Error(error.message);
}

export function subscribeToNewOrders(onOrder: (order: Order) => void): () => void {
  if (!supabase) {
    const handler = (event: Event) => onOrder((event as CustomEvent<Order>).detail);
    window.addEventListener('lf:new-order', handler);
    return () => window.removeEventListener('lf:new-order', handler);
  }
  const client = requireOwnerClient();
  const channel = client
    .channel('owner-new-orders')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'orders' }, async (payload) => {
      const id = asString((payload.new as Row).id);
      const { data } = await client.from('orders').select('*, order_items(*)').eq('id', id).maybeSingle();
      if (data) onOrder(mapOrder(data as Row));
    })
    .subscribe();
  return () => { void client.removeChannel(channel); };
}

export async function registerPushDevice(token: string, platform: 'android' | 'ios' | 'web'): Promise<void> {
  if (!supabase) {
    writeLocal('lf-demo-push-device', { token, platform, updatedAt: new Date().toISOString() });
    return;
  }
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Sign in as owner before enabling push alerts.');
  const { error } = await requireOwnerClient().from('push_devices').upsert({
    owner_id: data.user.id,
    platform,
    token,
    app_version: import.meta.env.VITE_APP_VERSION ?? '1.0.0',
    is_active: true,
    last_seen_at: new Date().toISOString(),
  }, { onConflict: 'token' });
  if (error) throw new Error(error.message);
}

export { isSupabaseConfigured };
