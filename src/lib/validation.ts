import { isAllowedQuantityRange, isValidIndianMobile, normalizeIndianMobile } from './utils';
import type { PlaceOrderInput } from './types';

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
  normalized?: PlaceOrderInput;
}

const PRODUCT_SLUGS = new Set(['neem', 'babool', 'mango']);

export function validatePlaceOrder(input: PlaceOrderInput, today = new Date()): ValidationResult {
  const errors: Record<string, string> = {};
  const shopName = input.shopName.trim();
  const mobile = normalizeIndianMobile(input.mobile);
  const deliveryAddress = input.deliveryAddress.trim();
  const items = input.items.filter((item) => item.quantityRange);

  if (shopName.length < 2) errors.shopName = 'Enter your shop or customer name.';
  if (!isValidIndianMobile(mobile)) errors.mobile = 'Enter a valid 10-digit Indian mobile number.';
  if (deliveryAddress.length < 10) errors.deliveryAddress = 'Enter the full delivery address.';
  if (!input.deliveryDate) {
    errors.deliveryDate = 'Select a delivery date.';
  } else {
    const selected = new Date(`${input.deliveryDate}T23:59:59`);
    const startOfToday = new Date(today);
    startOfToday.setHours(0, 0, 0, 0);
    if (Number.isNaN(selected.getTime()) || selected < startOfToday) {
      errors.deliveryDate = 'Delivery date cannot be in the past.';
    }
  }
  if (!input.deliveryTime) errors.deliveryTime = 'Select a delivery time.';
  if (items.length === 0) errors.items = 'Select at least one wood type and approximate quantity.';
  for (const item of items) {
    if (!PRODUCT_SLUGS.has(item.productSlug)) errors.items = 'One selected wood type is not available.';
    if (!isAllowedQuantityRange(item.quantityRange)) {
      errors.items = 'Select quantity from the approximate kg range list only.';
    }
  }
  if (new Set(items.map((item) => item.productSlug)).size !== items.length) {
    errors.items = 'Each wood type can be selected only once.';
  }
  if (!input.idempotencyKey || input.idempotencyKey.length < 12) {
    errors.form = 'Order session expired. Please refresh and try again.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    normalized: {
      ...input,
      shopName,
      mobile,
      deliveryAddress,
      notes: input.notes.trim(),
      items,
    },
  };
}

export function validateTracking(orderCode: string, mobile: string): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!/^FW-\d{4,}$/i.test(orderCode.trim())) errors.orderCode = 'Enter the order code, for example FW-1001.';
  if (!isValidIndianMobile(mobile)) errors.mobile = 'Enter the same 10-digit mobile used for the order.';
  return errors;
}

export function canViewTrackedOrder(orderMobile: string, suppliedMobile: string): boolean {
  return normalizeIndianMobile(orderMobile) === normalizeIndianMobile(suppliedMobile)
    && isValidIndianMobile(suppliedMobile);
}
