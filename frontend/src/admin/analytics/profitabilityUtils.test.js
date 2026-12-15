import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { analyzeProfitabilityOrder, summarizeProfitabilityOrders } from './profitabilityUtils.js';

describe('profitability calculations', () => {
  it('estimates discounted product allocation and uses current product cost when no sale snapshot exists', () => {
    const order = {
      subtotal: 25000,
      total: 33000,
      shippingCost: 8000,
      items: [{
        productId: 12,
        title: 'Audífonos',
        price: 30000,
        quantity: 1,
        subtotal: 30000,
        unitCostAtSale: null
      }]
    };
    const costs = new Map([['12', 12000]]);

    const result = analyzeProfitabilityOrder(order, costs);

    assert.equal(result.allocationComplete, false);
    assert.equal(result.allocationEstimated, true);
    assert.equal(result.items[0].analysisRevenue, 25000);
    assert.equal(result.items[0].analysisUnitCost, 12000);
    assert.equal(result.currentCostEstimated, true);
    assert.equal(result.grossProfit, 13000);
  });

  it('keeps sale-time cost snapshots and aggregates gross margin without shipping', () => {
    const report = summarizeProfitabilityOrders([{
      subtotal: 25000,
      total: 33000,
      shippingCost: 8000,
      items: [{
        productId: 12,
        price: 25000,
        quantity: 1,
        subtotal: 25000,
        unitCostAtSale: 10000
      }]
    }]);

    assert.equal(report.revenue, 25000);
    assert.equal(report.grossProfit, 15000);
    assert.equal(report.grossMargin, 60);
    assert.equal(report.estimatedCostOrders, 0);
    assert.equal(report.estimatedAllocationOrders, 0);
  });

  it('distributes a discounted subtotal across multiple products without losing cents', () => {
    const result = analyzeProfitabilityOrder({
      subtotal: 40000,
      total: 48000,
      shippingCost: 8000,
      items: [
        { productId: 1, price: 30000, quantity: 1, subtotal: 30000, unitCostAtSale: 12000 },
        { productId: 2, price: 10000, quantity: 2, subtotal: 20000, unitCostAtSale: 4000 }
      ]
    });

    assert.deepEqual(result.items.map(item => item.analysisRevenue), [24000, 16000]);
    assert.equal(result.items.reduce((sum, item) => sum + item.analysisRevenue, 0), 40000);
    assert.equal(result.grossProfit, 20000);
  });
});
