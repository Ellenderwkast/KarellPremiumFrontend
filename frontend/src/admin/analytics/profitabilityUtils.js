import { getOrderProductRevenue } from './periodUtils.js';

const hasNumericValue = value => (
  value !== null &&
  value !== undefined &&
  String(value).trim() !== '' &&
  Number.isFinite(Number(value))
);

const roundMoney = value => Math.round((Number(value) + Number.EPSILON) * 100) / 100;

const getItemRevenue = item => {
  const analysisRevenue = Number(item?.analysisRevenue);
  if (Number.isFinite(analysisRevenue)) return analysisRevenue;
  const subtotal = item?.subtotal == null ? Number.NaN : Number(item.subtotal);
  return Number.isFinite(subtotal) ? subtotal : (Number(item?.price) || 0) * (Number(item?.quantity) || 0);
};

const getReferenceRevenue = item => {
  const quantity = Number(item?.quantity) || 0;
  const candidates = [
    Number(item?.catalogPriceAtSale) * quantity,
    Number(item?.price) * quantity,
    Number(item?.subtotal)
  ];
  return candidates.find(value => Number.isFinite(value) && value > 0) || 0;
};

const distributeRevenue = (items, revenue) => {
  const recordedValues = items.map(getItemRevenue);
  const recordedTotal = recordedValues.reduce((sum, value) => sum + value, 0);
  if (Math.abs(recordedTotal - revenue) < 0.02) {
    return { items: items.map((item, index) => ({ ...item, analysisRevenue: recordedValues[index] })), estimated: false };
  }

  const referenceValues = items.map(getReferenceRevenue);
  const referenceTotal = referenceValues.reduce((sum, value) => sum + value, 0);
  const quantityTotal = items.reduce((sum, item) => sum + Math.max(0, Number(item?.quantity) || 0), 0);
  let allocated = 0;
  const distributed = items.map((item, index) => {
    const weight = referenceTotal > 0
      ? referenceValues[index] / referenceTotal
      : quantityTotal > 0
        ? Math.max(0, Number(item?.quantity) || 0) / quantityTotal
        : 1 / items.length;
    const itemRevenue = index === items.length - 1
      ? roundMoney(revenue - allocated)
      : roundMoney(revenue * weight);
    allocated = roundMoney(allocated + itemRevenue);
    return { ...item, analysisRevenue: itemRevenue };
  });
  return { items: distributed, estimated: items.length > 0 };
};

const getUnitCost = (item, currentProductCosts) => {
  const snapshotCost = Number(item?.unitCostAtSale);
  if (
    item?.unitCostAtSale !== null &&
    item?.unitCostAtSale !== undefined &&
    Number.isFinite(snapshotCost) &&
    snapshotCost >= 0
  ) {
    return { value: snapshotCost, estimated: false };
  }

  const currentCost = currentProductCosts.get(String(item?.productId));
  if (Number.isFinite(currentCost) && currentCost >= 0) {
    return { value: currentCost, estimated: true };
  }
  return { value: null, estimated: false };
};

export const analyzeProfitabilityOrder = (order, currentProductCosts = new Map()) => {
  const sourceItems = Array.isArray(order?.items) ? order.items : [];
  const recordedRevenue = sourceItems.reduce((sum, item) => sum + getItemRevenue(item), 0);
  const hasOrderRevenue = hasNumericValue(order?.subtotal) || hasNumericValue(order?.total);
  const calculatedRevenue = hasOrderRevenue ? getOrderProductRevenue(order) : recordedRevenue;
  const revenueComplete = Number.isFinite(calculatedRevenue) && calculatedRevenue >= 0;
  const allocationComplete = revenueComplete && Math.abs(recordedRevenue - calculatedRevenue) < 0.02;
  const allocation = revenueComplete
    ? distributeRevenue(sourceItems, calculatedRevenue)
    : { items: sourceItems, estimated: false };
  const analyzedItems = allocation.items.map(item => {
    const cost = getUnitCost(item, currentProductCosts);
    return {
      ...item,
      analysisUnitCost: cost.value,
      currentCostEstimated: cost.estimated
    };
  });
  const costComplete = analyzedItems.length > 0 && analyzedItems.every(item => item.analysisUnitCost !== null);
  const costOfGoods = costComplete
    ? analyzedItems.reduce((sum, item) => sum + item.analysisUnitCost * (Number(item.quantity) || 0), 0)
    : null;
  const grossProfit = costComplete && revenueComplete ? calculatedRevenue - costOfGoods : null;
  const expenses = order?.operatingExpenses == null ? null : Number(order.operatingExpenses);

  return {
    ...order,
    items: analyzedItems,
    revenue: revenueComplete ? calculatedRevenue : 0,
    revenueComplete,
    allocationComplete,
    allocationAvailable: analyzedItems.length > 0 && revenueComplete,
    allocationEstimated: allocation.estimated,
    costComplete,
    currentCostEstimated: analyzedItems.some(item => item.currentCostEstimated),
    costOfGoods,
    grossProfit,
    expenses,
    netProfit: grossProfit == null || expenses == null ? null : grossProfit - expenses
  };
};

export const summarizeProfitabilityOrders = (orders, currentProductCosts = new Map()) => {
  const analyzed = orders.map(order => analyzeProfitabilityOrder(order, currentProductCosts));
  const tracked = analyzed.filter(order => order.costComplete && order.revenueComplete);
  const allFinancialsTracked = analyzed.length > 0 && tracked.length === analyzed.length;
  const allExpensesRecorded = allFinancialsTracked && tracked.every(order => order.expenses !== null);
  const revenue = analyzed
    .filter(order => order.revenueComplete)
    .reduce((sum, order) => sum + order.revenue, 0);
  const trackedRevenue = tracked.reduce((sum, order) => sum + order.revenue, 0);
  const grossProfit = tracked.reduce((sum, order) => sum + order.grossProfit, 0);
  const netProfit = allExpensesRecorded
    ? tracked.reduce((sum, order) => sum + order.netProfit, 0)
    : null;

  return {
    analyzed,
    orderCount: analyzed.length,
    revenue,
    trackedRevenue,
    trackedOrders: tracked.length,
    missingCostOrders: analyzed.filter(order => !order.costComplete).length,
    estimatedCostOrders: analyzed.filter(order => order.currentCostEstimated).length,
    missingRevenueOrders: analyzed.filter(order => !order.revenueComplete).length,
    missingAllocationOrders: analyzed.filter(order => !order.allocationAvailable).length,
    estimatedAllocationOrders: analyzed.filter(order => order.allocationEstimated).length,
    grossProfit,
    grossMargin: trackedRevenue > 0 ? (grossProfit / trackedRevenue) * 100 : null,
    netProfit,
    missingExpenseOrders: tracked.filter(order => order.expenses === null).length
  };
};
