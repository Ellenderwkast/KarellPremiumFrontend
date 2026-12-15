import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  getOrderProductRevenue,
  getOrderShippingRevenue,
  getOrderTotalRevenue,
  getPeriodBounds,
  RECOGNIZED_SALE_STATUSES
} from './periodUtils.js';

describe('Dashboard sales calculations', () => {
  it('uses the product subtotal as revenue and keeps shipping separate from the collected total', () => {
    const order = { total: 128000, shippingCost: 8000, subtotal: 120000 };

    assert.equal(getOrderTotalRevenue(order), 128000);
    assert.equal(getOrderProductRevenue(order), 120000);
    assert.equal(getOrderShippingRevenue(order), 8000);
  });

  it('prefers the explicit product subtotal and falls back to legacy totals when absent', () => {
    assert.equal(getOrderProductRevenue({ total: 5000, shippingCost: 8000, subtotal: 4200 }), 4200);
    assert.equal(getOrderProductRevenue({ total: 120000, shippingCost: 8000 }), 112000);
    assert.equal(getOrderTotalRevenue({ subtotal: 30000, shippingCost: 8000 }), 38000);
    assert.equal(getOrderTotalRevenue({ total: 30000, subtotal: 30000, shippingCost: 8000 }), 38000);
  });

  it('recognizes processing sales but excludes pending orders', () => {
    assert.equal(RECOGNIZED_SALE_STATUSES.has('processing'), true);
    assert.equal(RECOGNIZED_SALE_STATUSES.has('pending'), false);
  });

  it('uses calendar week and month boundaries consistently', () => {
    const week = getPeriodBounds('week', '2026-12-17');
    const month = getPeriodBounds('month', '2026-12');

    assert.equal(week.start.getDay(), 1);
    assert.equal(week.start.getDate(), 14);
    assert.equal(week.end.getDate(), 21);
    assert.equal(month.start.getDate(), 1);
    assert.equal(month.end.getMonth(), 0);
    assert.equal(month.end.getFullYear(), 2027);
  });
});
