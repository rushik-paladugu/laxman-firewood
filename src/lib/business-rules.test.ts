import { describe, expect, it } from 'vitest';
import { ADMIN_WHATSAPP_GREETING, DEFAULT_SETTINGS, QUANTITY_RANGES } from './constants';
import { calculateDashboardSummary, orderBalance } from './calculations';
import type { Order, PlaceOrderInput } from './types';
import { adminWhatsappHref, isValidIndianMobile, normalizeIndianMobile, whatsappHref } from './utils';
import { canViewTrackedOrder, validatePlaceOrder, validateTracking } from './validation';

describe('quantity ranges', () => {
  it('starts 1-100, continues in 100 kg steps, and ends 8000-8500', () => {
    expect(QUANTITY_RANGES[0]).toEqual({ label: '1-100 kg', minKg: 1, maxKg: 100 });
    expect(QUANTITY_RANGES[1]).toEqual({ label: '100-200 kg', minKg: 100, maxKg: 200 });
    expect(QUANTITY_RANGES.at(-2)).toEqual({ label: '7900-8000 kg', minKg: 7900, maxKg: 8000 });
    expect(QUANTITY_RANGES.at(-1)).toEqual({ label: '8000-8500 kg', minKg: 8000, maxKg: 8500 });
    expect(QUANTITY_RANGES).toHaveLength(81);
  });
});

describe('phone and WhatsApp normalization', () => {
  it('normalizes Indian numbers with country code, zero, spaces and symbols', () => {
    expect(normalizeIndianMobile('+91 93980 61959')).toBe('9398061959');
    expect(normalizeIndianMobile('08919349920')).toBe('8919349920');
    expect(isValidIndianMobile('9398061959')).toBe(true);
    expect(isValidIndianMobile('1234567890')).toBe(false);
  });

  it('uses permanent WhatsApp by default and exact admin greeting', () => {
    expect(DEFAULT_SETTINGS.callNumbers).toEqual(['8919349920', '9398061959']);
    expect(DEFAULT_SETTINGS.whatsappNumber).toBe('9398061959');
    expect(ADMIN_WHATSAPP_GREETING).toBe(
      'Hi Sir/Madam,\nThis is Laxman Firewood.\nHow much is your requirement in kgs/quintal and what type of wood you need?',
    );
    expect(adminWhatsappHref('98765 43210')).toContain('https://wa.me/919876543210?text=');
    expect(decodeURIComponent(adminWhatsappHref('9876543210').split('text=')[1])).toBe(ADMIN_WHATSAPP_GREETING);
    expect(whatsappHref('123', 'hello')).toBe('#');
  });
});

const validOrder: PlaceOrderInput = {
  shopName: 'Demo Hotel',
  mobile: '+91 98765 43210',
  deliveryAddress: 'Road No. 1, Banjara Hills, Hyderabad',
  deliveryDate: '2099-01-01',
  deliveryTime: 'Morning (7 AM - 11 AM)',
  items: [{ productSlug: 'neem', quantityRange: '500-600 kg' }],
  notes: '',
  preferredPayment: 'Cash on delivery',
  repeatOrder: 'Weekly',
  source: 'web',
  idempotencyKey: '1234567890abcdef',
};

describe('order validation', () => {
  it('accepts and normalizes a valid approximate-range order', () => {
    const result = validatePlaceOrder(validOrder, new Date('2026-12-23T00:00:00'));
    expect(result.valid).toBe(true);
    expect(result.normalized?.mobile).toBe('9876543210');
  });

  it('rejects exact/non-listed quantities, duplicate woods and invalid mobile', () => {
    const result = validatePlaceOrder({
      ...validOrder,
      mobile: '12345',
      items: [
        { productSlug: 'neem', quantityRange: '550 kg' },
        { productSlug: 'neem', quantityRange: '500-600 kg' },
      ],
    });
    expect(result.valid).toBe(false);
    expect(result.errors.mobile).toBeTruthy();
    expect(result.errors.items).toBeTruthy();
  });
});

describe('tracking access', () => {
  it('requires order-code format and matching mobile', () => {
    expect(validateTracking('FW-1001', '9876543210')).toEqual({});
    expect(validateTracking('1001', '123').orderCode).toBeTruthy();
    expect(canViewTrackedOrder('9876543210', '+91 98765 43210')).toBe(true);
    expect(canViewTrackedOrder('9876543210', '9123456780')).toBe(false);
  });
});

function order(patch: Partial<Order>): Order {
  return {
    id: '1', orderCode: 'FW-1001', shopName: 'Demo', mobile: '9876543210',
    deliveryAddress: 'Hyderabad', deliveryDate: '2026-12-23', deliveryTime: 'Morning',
    status: 'new', paymentStatus: 'pending', paymentMethod: '', finalAmount: null,
    amountReceived: 0, actualWeightKg: null, customerNotes: '', ownerNotes: '',
    preferredPayment: '', repeatOrder: '', source: 'web', items: [],
    createdAt: '2026-12-23T00:00:00Z', updatedAt: '2026-12-23T00:00:00Z', ...patch,
  };
}

describe('dashboard calculations', () => {
  it('calculates balances and monthly summary without cancelled orders', () => {
    const orders = [
      order({ id: '1', status: 'new', finalAmount: 10000, amountReceived: 2500 }),
      order({ id: '2', status: 'delivered', deliveryDate: '2026-12-20', finalAmount: 5000, amountReceived: 5000, paymentStatus: 'paid' }),
      order({ id: '3', status: 'cancelled', finalAmount: 99999, amountReceived: 0 }),
    ];
    expect(orderBalance(orders[0])).toBe(7500);
    expect(calculateDashboardSummary(orders, '2026-12-23')).toEqual({
      newOrders: 1,
      todayDeliveries: 1,
      pendingPaymentOrders: 1,
      pendingAmount: 7500,
      monthlySales: 15000,
      monthlyCollected: 7500,
      deliveredThisMonth: 1,
    });
  });
});
