import type { BusinessSettings, NotificationSettings, Product, QuantityRange } from './types';

export const ADMIN_WHATSAPP_GREETING =
  'Hi Sir/Madam,\nThis is Laxman Firewood.\nHow much is your requirement in kgs/quintal and what type of wood you need?';

export const CUSTOMER_WHATSAPP_ENQUIRY =
  'Hi Laxman Firewood, I need firewood for my kitchen in Hyderabad. Please share today’s price and delivery details. My approximate requirement is ___ kg and wood type is ___.';

export const WEIGHBRIDGE_NOTE =
  'Exact weight may vary. Final weight will be confirmed on the weighbridge.';

export const DEFAULT_SETTINGS: BusinessSettings = {
  businessName: 'Laxman Firewood',
  headline: 'Dry firewood for your kitchen, delivered across Hyderabad',
  serviceArea: 'Hyderabad',
  callNumbers: ['8919349920', '9398061959'],
  // Production default is the permanent WhatsApp number. The older Muse Space
  // temporarily used 8919349920 for testing; do not carry that into production.
  whatsappNumber: '9398061959',
  supportEmail: '',
  businessAddress: '',
  legalName: '',
  orderNote: 'Prices are negotiable. We will confirm the final agreed amount with you.',
};

export const DEFAULT_PRODUCTS: Product[] = [
  {
    id: 'neem',
    slug: 'neem',
    name: 'Neem wood',
    description: 'Dry neem firewood for steady kitchen heat.',
    pricePerKg: null,
    priceNote: 'Price negotiable',
    isActive: true,
    sortOrder: 1,
  },
  {
    id: 'babool',
    slug: 'babool',
    name: 'Babool wood',
    description: 'Dry babool firewood for restaurants, bakeries and hostels.',
    pricePerKg: null,
    priceNote: 'Price negotiable',
    isActive: true,
    sortOrder: 2,
  },
  {
    id: 'mango',
    slug: 'mango',
    name: 'Mango wood',
    description: 'Dry mango firewood for everyday commercial cooking.',
    pricePerKg: null,
    priceNote: 'Price negotiable',
    isActive: true,
    sortOrder: 3,
  },
];

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  websiteAlerts: true,
  sound: false,
  browserNotifications: false,
  pushAlerts: false,
  smsAlerts: false,
  whatsappAlerts: false,
  alertMobileNumbers: ['8919349920', '9398061959'],
};

export function buildQuantityRanges(): QuantityRange[] {
  const ranges: QuantityRange[] = [{ label: '1-100 kg', minKg: 1, maxKg: 100 }];
  for (let min = 100; min <= 7900; min += 100) {
    ranges.push({ label: `${min}-${min + 100} kg`, minKg: min, maxKg: min + 100 });
  }
  ranges.push({ label: '8000-8500 kg', minKg: 8000, maxKg: 8500 });
  return ranges;
}

export const QUANTITY_RANGES = buildQuantityRanges();
export const QUANTITY_RANGE_LABELS = QUANTITY_RANGES.map((range) => range.label);

export const ORDER_STATUSES = [
  { value: 'new', label: 'New' },
  { value: 'accepted', label: 'Accepted' },
  { value: 'preparing', label: 'Preparing' },
  { value: 'out_for_delivery', label: 'Out for delivery' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
] as const;

export const DELIVERY_TIME_OPTIONS = [
  'Morning (7 AM - 11 AM)',
  'Afternoon (11 AM - 3 PM)',
  'Evening (3 PM - 7 PM)',
  'Night (7 PM - 10 PM)',
  'Call me to confirm time',
];
