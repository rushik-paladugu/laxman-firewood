import type { Order } from './types';

export interface DashboardSummary {
  newOrders: number;
  todayDeliveries: number;
  pendingPaymentOrders: number;
  pendingAmount: number;
  monthlySales: number;
  monthlyCollected: number;
  deliveredThisMonth: number;
}

export function orderBalance(order: Pick<Order, 'finalAmount' | 'amountReceived' | 'paymentStatus'>): number {
  if (order.finalAmount === null || order.paymentStatus === 'paid' || order.paymentStatus === 'not_applicable') return 0;
  return Math.max(0, order.finalAmount - (order.amountReceived || 0));
}

export function calculateDashboardSummary(orders: Order[], today: string, monthPrefix = today.slice(0, 7)): DashboardSummary {
  const active = orders.filter((order) => order.status !== 'cancelled');
  const monthOrders = active.filter((order) => order.deliveryDate.startsWith(monthPrefix));
  return {
    newOrders: active.filter((order) => order.status === 'new').length,
    todayDeliveries: active.filter((order) => order.deliveryDate === today && order.status !== 'delivered').length,
    pendingPaymentOrders: active.filter((order) => orderBalance(order) > 0).length,
    pendingAmount: active.reduce((sum, order) => sum + orderBalance(order), 0),
    monthlySales: monthOrders.reduce((sum, order) => sum + (order.finalAmount ?? 0), 0),
    monthlyCollected: monthOrders.reduce((sum, order) => sum + (order.amountReceived || 0), 0),
    deliveredThisMonth: monthOrders.filter((order) => order.status === 'delivered').length,
  };
}
