import { ADMIN_WHATSAPP_GREETING, QUANTITY_RANGES } from './constants';
import type { Order, PlatformSource, QuantityRange } from './types';

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

/** Normalize an Indian mobile to 10 digits when possible. */
export function normalizeIndianMobile(value: string): string {
  let digits = digitsOnly(value);
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isValidIndianMobile(value: string): boolean {
  return /^[6-9]\d{9}$/.test(normalizeIndianMobile(value));
}

export function formatIndianMobile(value: string): string {
  const mobile = normalizeIndianMobile(value);
  return mobile.length === 10 ? `+91 ${mobile.slice(0, 5)} ${mobile.slice(5)}` : value;
}

export function telHref(value: string): string {
  const mobile = normalizeIndianMobile(value);
  return mobile.length === 10 ? `tel:+91${mobile}` : `tel:${digitsOnly(value)}`;
}

export function whatsappHref(mobile: string, message: string): string {
  const normalized = normalizeIndianMobile(mobile);
  if (!isValidIndianMobile(normalized)) return '#';
  return `https://wa.me/91${normalized}?text=${encodeURIComponent(message)}`;
}

export function adminWhatsappHref(customerMobile: string): string {
  return whatsappHref(customerMobile, ADMIN_WHATSAPP_GREETING);
}

export function findQuantityRange(label: string): QuantityRange | undefined {
  return QUANTITY_RANGES.find((range) => range.label === label);
}

export function isAllowedQuantityRange(label: string): boolean {
  return Boolean(findQuantityRange(label));
}

export function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return 'To confirm';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatDate(value: string): string {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
}

export function formatDateTime(value: string): string {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

export function todayIsoDate(timeZone = 'Asia/Kolkata'): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function orderItemsSummary(order: Pick<Order, 'items'>): string {
  return order.items.map((item) => `${item.productName}: approx. ${item.quantityRange}`).join(', ');
}

export function createIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `order-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function detectSource(isNative: boolean, platform: string): PlatformSource {
  if (isNative && platform === 'android') return 'android';
  if (isNative && platform === 'ios') return 'ios';
  if (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) return 'pwa';
  return 'web';
}

export function safeExternalOpen(url: string): void {
  if (!url || url === '#') return;
  window.open(url, '_blank', 'noopener,noreferrer');
}
