export type ProductSlug = 'neem' | 'babool' | 'mango';
export type OrderStatus = 'new' | 'accepted' | 'preparing' | 'out_for_delivery' | 'delivered' | 'cancelled';
export type PaymentStatus = 'pending' | 'partial' | 'paid' | 'not_applicable';
export type PaymentMethod = 'cash' | 'upi' | 'bank_transfer' | 'credit' | 'other' | '';
export type PlatformSource = 'web' | 'android' | 'ios' | 'pwa';

export interface Product {
  id: string;
  slug: ProductSlug;
  name: string;
  description: string;
  pricePerKg: number | null;
  priceNote: string;
  isActive: boolean;
  sortOrder: number;
}

export interface BusinessSettings {
  businessName: string;
  headline: string;
  serviceArea: string;
  callNumbers: string[];
  whatsappNumber: string;
  supportEmail: string;
  businessAddress: string;
  legalName: string;
  orderNote: string;
}

export interface QuantityRange {
  label: string;
  minKg: number;
  maxKg: number;
}

export interface OrderItemInput {
  productSlug: ProductSlug;
  quantityRange: string;
}

export interface OrderItem extends OrderItemInput {
  id?: string;
  productName: string;
  minKg: number;
  maxKg: number;
}

export interface PlaceOrderInput {
  shopName: string;
  mobile: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliveryTime: string;
  items: OrderItemInput[];
  notes: string;
  preferredPayment: string;
  repeatOrder: string;
  source: PlatformSource;
  idempotencyKey: string;
  turnstileToken?: string;
}

export interface Order {
  id: string;
  orderCode: string;
  customerId?: string;
  shopName: string;
  mobile: string;
  deliveryAddress: string;
  deliveryDate: string;
  deliveryTime: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  finalAmount: number | null;
  amountReceived: number;
  actualWeightKg: number | null;
  customerNotes: string;
  ownerNotes: string;
  preferredPayment: string;
  repeatOrder: string;
  source: PlatformSource;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface TrackedOrder {
  orderCode: string;
  shopName: string;
  status: OrderStatus;
  deliveryDate: string;
  deliveryTime: string;
  items: OrderItem[];
  finalAmount: number | null;
  amountReceived: number;
  paymentStatus: PaymentStatus;
  actualWeightKg: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  shopName: string;
  mobile: string;
  deliveryAddress: string;
  notes: string;
  repeatOrder: string;
  createdAt: string;
  updatedAt: string;
  orderCount?: number;
  lastOrderAt?: string;
}

export interface NotificationSettings {
  websiteAlerts: boolean;
  sound: boolean;
  browserNotifications: boolean;
  pushAlerts: boolean;
  smsAlerts: boolean;
  whatsappAlerts: boolean;
  alertMobileNumbers: string[];
}

export interface DashboardData {
  orders: Order[];
  customers: Customer[];
  products: Product[];
  settings: BusinessSettings;
  notificationSettings: NotificationSettings;
  mode: 'supabase' | 'demo';
  ownerEmail: string;
}
