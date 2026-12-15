import { useMemo, useState } from 'react';
import { Download, TrendingUp } from 'lucide-react';
import { orderService } from '../../services/api';
import {
  channelKey,
  formatCurrency,
  formatPeriodRange,
  getOrderProductRevenue,
  getOrderShippingRevenue,
  getPeriodBounds,
  parseAdminDate,
  RECOGNIZED_SALE_STATUSES,
  SALES_CHANNELS
} from './periodUtils';

const todayInputValue = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

const currentMonthValue = () => todayInputValue().slice(0, 7);
const getItemRevenue = item => {
  const qty = Number(item?.quantity) || 0;
  const subtotal = item?.subtotal == null ? Number.NaN : Number(item.subtotal);
  return Number.isFinite(subtotal) ? subtotal : (Number(item?.price) || 0) * qty;
};

const analyzeOrder = order => {
  const items = Array.isArray(order?.items) ? order.items : [];
  const lineRevenue = items.reduce((sum, item) => sum + getItemRevenue(item), 0);
  const collectedTotal = Number(order?.total);
  const hasCollectedTotal = order?.total !== null && order?.total !== undefined && Number.isFinite(collectedTotal);
  const calculatedRevenue = hasCollectedTotal ? getOrderProductRevenue(order) : lineRevenue;
  const revenueComplete = Number.isFinite(calculatedRevenue) &&
    calculatedRevenue >= 0 &&
    (!hasCollectedTotal || collectedTotal >= getOrderShippingRevenue(order));
  const revenue = revenueComplete ? calculatedRevenue : 0;
  const allocationComplete = revenueComplete && Math.abs(lineRevenue - revenue) < 0.02;
  const costComplete = items.length > 0 && items.every(item => (
    item?.unitCostAtSale !== null &&
    item?.unitCostAtSale !== undefined &&
    Number.isFinite(Number(item.unitCostAtSale)) &&
    Number(item.unitCostAtSale) >= 0
  ));
  const costOfGoods = costComplete
    ? items.reduce((sum, item) => sum + (Number(item.unitCostAtSale) || 0) * (Number(item.quantity) || 0), 0)
    : null;
  const grossProfit = costComplete && revenueComplete ? revenue - costOfGoods : null;
  const expenses = order?.operatingExpenses == null ? null : Number(order.operatingExpenses);
  return {
    ...order,
    items,
    revenue,
    revenueComplete,
    allocationComplete,
    costComplete,
    costOfGoods,
    grossProfit,
    expenses,
    netProfit: grossProfit == null || expenses == null ? null : grossProfit - expenses
  };
};

const summarizeOrders = orders => {
  const analyzed = orders.map(analyzeOrder);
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
    missingRevenueOrders: analyzed.filter(order => !order.revenueComplete).length,
    missingAllocationOrders: analyzed.filter(order => !order.allocationComplete).length,
    grossProfit,
    grossMargin: trackedRevenue > 0 ? (grossProfit / trackedRevenue) * 100 : null,
    netProfit,
    missingExpenseOrders: tracked.filter(order => order.expenses === null).length
  };
};

const csvCell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;

function AdminProfitability({ orders, onOrderUpdated }) {
  const [period, setPeriod] = useState('month');
  const [periodValue, setPeriodValue] = useState(currentMonthValue);
  const [channel, setChannel] = useState('all');
  const [expenseDrafts, setExpenseDrafts] = useState({});
  const [savingOrderId, setSavingOrderId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const report = useMemo(() => {
    const bounds = getPeriodBounds(period, periodValue);
    const matches = (order, start, end) => {
      const date = parseAdminDate(order?.createdAt);
      return date && date >= start && date < end && RECOGNIZED_SALE_STATUSES.has(order.status) &&
        (channel === 'all' || channelKey(order) === channel);
    };
    const periodOrders = (Array.isArray(orders) ? orders : []).filter(order => matches(order, bounds.start, bounds.end));
    const previousOrders = (Array.isArray(orders) ? orders : []).filter(order => matches(order, bounds.previousStart, bounds.previousEnd));
    return {
      bounds,
      current: summarizeOrders(periodOrders),
      previous: summarizeOrders(previousOrders)
    };
  }, [orders, period, periodValue, channel]);

  const productStats = useMemo(() => {
    const byProduct = new Map();
    for (const order of report.current.analyzed) {
      for (const item of order.items) {
        const key = String(item.productId || item.title || 'unknown');
        const row = byProduct.get(key) || {
          key,
          title: item.title || 'Producto',
          units: 0,
          revenue: 0,
          revenueUnits: 0,
          costOfGoods: 0,
          costedUnits: 0,
          grossProfit: 0
        };
        const quantity = Number(item.quantity) || 0;
        row.units += quantity;
        if (order.allocationComplete) {
          row.revenue += getItemRevenue(item);
          row.revenueUnits += quantity;
        }
        if (order.allocationComplete &&
            item.unitCostAtSale !== null &&
            item.unitCostAtSale !== undefined &&
            Number.isFinite(Number(item.unitCostAtSale))) {
          const cost = Number(item.unitCostAtSale) * quantity;
          row.costOfGoods += cost;
          row.costedUnits += quantity;
          row.grossProfit += getItemRevenue(item) - cost;
        }
        byProduct.set(key, row);
      }
    }
    return [...byProduct.values()];
  }, [report.current]);

  const bestSellingProducts = [...productStats].sort((a, b) => b.units - a.units).slice(0, 8);
  const mostProfitableProducts = [...productStats]
    .filter(product => product.costedUnits > 0)
    .sort((a, b) => b.grossProfit - a.grossProfit)
    .slice(0, 8);

  const updatePeriod = nextPeriod => {
    setPeriod(nextPeriod);
    if (nextPeriod === 'month') setPeriodValue(currentMonthValue());
    else if (nextPeriod === 'year') setPeriodValue(String(new Date().getFullYear()));
    else setPeriodValue(todayInputValue());
  };

  const getExpensesDraft = order => (
    Object.prototype.hasOwnProperty.call(expenseDrafts, order.id)
      ? expenseDrafts[order.id]
      : (order.expenses == null ? '' : String(order.expenses))
  );

  const saveExpenses = async order => {
    const value = getExpensesDraft(order);
    if (String(value).trim() === '' || !Number.isFinite(Number(value)) || Number(value) < 0) {
      setFeedback({ type: 'error', text: 'Registra los gastos operativos como un valor igual o mayor que cero.' });
      return;
    }
    try {
      setSavingOrderId(order.id);
      setFeedback(null);
      const response = await orderService.updateProfitability(order.id, Number(value));
      onOrderUpdated?.(response.data);
      setExpenseDrafts(previous => ({ ...previous, [order.id]: String(response.data.operatingExpenses) }));
      setFeedback({ type: 'success', text: `Gastos del pedido #${order.id} guardados.` });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error?.response?.data?.message || 'No se pudieron guardar los gastos operativos.'
      });
    } finally {
      setSavingOrderId(null);
    }
  };

  const exportReport = () => {
    const header = ['Pedido', 'Fecha', 'Canal', 'Estado', 'Ingreso por productos', 'Asignación por producto', 'Costo de productos', 'Ganancia bruta', 'Gastos operativos', 'Ganancia neta'];
    const rows = report.current.analyzed.map(order => [
      order.id,
      order.createdAt,
      SALES_CHANNELS.find(item => item.key === channelKey(order))?.label || 'Otro',
      order.status,
      order.revenue.toFixed(2),
      order.allocationComplete ? 'Prorrateo registrado' : 'Reparto por producto no disponible',
      order.costOfGoods == null ? 'Sin costo histórico' : order.costOfGoods.toFixed(2),
      order.grossProfit == null ? 'Sin costo histórico' : order.grossProfit.toFixed(2),
      order.expenses == null ? 'Sin registrar' : order.expenses.toFixed(2),
      order.netProfit == null ? 'No calculable' : order.netProfit.toFixed(2)
    ]);
    const csv = [header, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
    const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `rentabilidad-${period}-${periodValue || 'periodo'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const grossDifference = report.current.grossProfit - report.previous.grossProfit;
  const periodInputType = period === 'month' ? 'month' : period === 'year' ? 'number' : 'date';

  return (
    <section className="profitability-module" aria-labelledby="profitability-title">
      <header className="profitability-header">
        <div>
          <span className="profitability-eyebrow">Control financiero del negocio</span>
          <h1 id="profitability-title">Rentabilidad y ventas</h1>
          <p>La ganancia y el margen se calculan sobre productos; el envío se mantiene independiente.</p>
        </div>
        <button type="button" className="profitability-export-btn" onClick={exportReport}>
          <Download size={17} aria-hidden="true" /> Exportar reporte CSV
        </button>
      </header>

      <div className="profitability-filters">
        <label>
          <span>Periodo</span>
          <select value={period} onChange={event => updatePeriod(event.target.value)}>
            <option value="day">Día</option>
            <option value="week">Semana</option>
            <option value="month">Mes</option>
            <option value="year">Año</option>
          </select>
        </label>
        <label>
          <span>{period === 'month' ? 'Mes' : period === 'year' ? 'Año' : period === 'week' ? 'Semana de' : 'Día'}</span>
          <input
            type={periodInputType}
            value={periodValue}
            onChange={event => setPeriodValue(event.target.value)}
            min={period === 'year' ? '2000' : undefined}
            max={period === 'year' ? String(new Date().getFullYear() + 1) : undefined}
          />
        </label>
        <label>
          <span>Canal de venta</span>
          <select value={channel} onChange={event => setChannel(event.target.value)}>
            <option value="all">Todos los canales</option>
            {SALES_CHANNELS.map(item => <option value={item.key} key={item.key}>{item.label}</option>)}
          </select>
        </label>
        <div className="profitability-period-label">
          Periodo: <strong>{formatPeriodRange(report.bounds.start, report.bounds.end)}</strong>
        </div>
      </div>

      {feedback && <div className={`profitability-feedback is-${feedback.type}`} role={feedback.type === 'error' ? 'alert' : 'status'}>{feedback.text}</div>}
      {report.current.missingRevenueOrders > 0 && (
        <div className="profitability-feedback is-error" role="status">
          {report.current.missingRevenueOrders} pedido(s) tienen un total o envío inválido y no se incluyen en las ventas reconocidas ni en la ganancia.
        </div>
      )}
      {report.current.missingAllocationOrders > 0 && (
        <div className="profitability-feedback is-error" role="status">
          {report.current.missingAllocationOrders} pedido(s) no tienen el ingreso repartido por producto. Su venta total sí se conserva, pero no se incluyen en el análisis de rentabilidad individual por producto.
        </div>
      )}

      <div className="profitability-kpis">
        <article className="profitability-kpi">
          <span>Ventas reconocidas</span>
          <strong>{formatCurrency(report.current.revenue)}</strong>
          <small>{report.current.orderCount} pedidos pagados / enviados / entregados · ingreso de productos, sin envío</small>
        </article>
        <article className="profitability-kpi">
          <span>Ganancia bruta calculable</span>
          <strong>{formatCurrency(report.current.grossProfit)}</strong>
          <small>{report.current.trackedOrders} de {report.current.orderCount} pedidos · margen sin envío</small>
        </article>
        <article className="profitability-kpi">
          <span>Margen bruto registrado</span>
          <strong>{report.current.grossMargin == null ? '—' : `${report.current.grossMargin.toFixed(1)}%`}</strong>
          <small>Sobre ingresos de productos; excluye el envío</small>
        </article>
        <article className="profitability-kpi is-highlight">
          <span>Ganancia neta calculable</span>
          <strong>{report.current.netProfit == null ? 'Pendiente de datos' : formatCurrency(report.current.netProfit)}</strong>
          <small>
            {report.current.netProfit == null
              ? `${report.current.missingCostOrders} pedidos sin costo · ${report.current.missingExpenseOrders} sin gastos`
              : 'Ganancia bruta menos gastos operativos registrados'}
          </small>
        </article>
      </div>

      <section className="profitability-comparison" aria-label="Comparación con el periodo anterior">
        <div>
          <span>Ganancia bruta del periodo anterior</span>
          <strong>{formatCurrency(report.previous.grossProfit)}</strong>
        </div>
        <div>
          <span>Variación de ganancia bruta</span>
          <strong className={grossDifference >= 0 ? 'is-positive' : 'is-negative'}>
            {grossDifference > 0 ? '+' : ''}{formatCurrency(grossDifference)}
          </strong>
        </div>
        <div>
          <span>Pedidos con costo pendiente</span>
          <strong>{report.current.missingCostOrders}</strong>
        </div>
      </section>

      <div className="profitability-product-grid">
        <section className="profitability-panel">
          <header><TrendingUp size={18} aria-hidden="true" /><h2>Productos más vendidos</h2></header>
          {bestSellingProducts.length ? (
            <div className="profitability-table-wrap">
              <table className="profitability-table">
                <thead><tr><th>Producto</th><th>Unidades</th><th>Ingresos conocidos</th></tr></thead>
                <tbody>{bestSellingProducts.map(product => (
                  <tr key={product.key}>
                    <td>{product.title}</td>
                    <td>{product.units}</td>
                    <td>{product.revenueUnits > 0 ? formatCurrency(product.revenue) : 'Sin reparto por producto'}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="profitability-empty">No hay ventas reconocidas en este periodo.</p>}
        </section>
        <section className="profitability-panel">
          <header><TrendingUp size={18} aria-hidden="true" /><h2>Productos más rentables</h2></header>
          {mostProfitableProducts.length ? (
            <div className="profitability-table-wrap">
              <table className="profitability-table">
                <thead><tr><th>Producto</th><th>Unidades con costo</th><th>Ganancia bruta</th></tr></thead>
                <tbody>{mostProfitableProducts.map(product => (
                  <tr key={product.key}><td>{product.title}</td><td>{product.costedUnits}</td><td>{formatCurrency(product.grossProfit)}</td></tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="profitability-empty">Completa costos unitarios y registra ventas para calcular rentabilidad por producto.</p>}
        </section>
      </div>

      <section className="profitability-panel profitability-history">
        <header>
          <div><h2>Historial de ventas del periodo</h2><p>Los gastos deben incluir flete asumido, comisiones u otros costos operativos reales.</p></div>
          <span>{report.current.orderCount} ventas reconocidas</span>
        </header>
        {report.current.analyzed.length ? (
          <div className="profitability-table-wrap">
            <table className="profitability-table">
              <thead>
                <tr><th>Pedido / fecha</th><th>Canal</th><th>Venta producto</th><th>Costo producto</th><th>Ganancia bruta</th><th>Gastos operativos</th><th>Ganancia neta</th></tr>
              </thead>
              <tbody>
                {report.current.analyzed.slice(0, 100).map(order => (
                  <tr key={order.id}>
                    <td>#{order.id}<small>{parseAdminDate(order.createdAt)?.toLocaleDateString('es-CO') || 'Fecha no disponible'}</small></td>
                    <td>{SALES_CHANNELS.find(item => item.key === channelKey(order))?.label || 'Otro'}</td>
                    <td>{formatCurrency(order.revenue)}</td>
                    <td>{order.costOfGoods == null ? <span className="profitability-missing">Sin dato histórico</span> : formatCurrency(order.costOfGoods)}</td>
                    <td>{order.grossProfit == null ? '—' : formatCurrency(order.grossProfit)}</td>
                    <td>
                      <div className="profitability-expense-editor">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          aria-label={`Gastos operativos del pedido ${order.id}`}
                          placeholder="Sin registrar"
                          value={getExpensesDraft(order)}
                          onChange={event => setExpenseDrafts(previous => ({ ...previous, [order.id]: event.target.value }))}
                        />
                        <button
                          type="button"
                          onClick={() => saveExpenses(order)}
                          disabled={savingOrderId === order.id || getExpensesDraft(order) === ''}
                        >
                          {savingOrderId === order.id ? 'Guardando' : 'Guardar'}
                        </button>
                      </div>
                    </td>
                    <td>{order.netProfit == null ? '—' : formatCurrency(order.netProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {report.current.analyzed.length > 100 && <p className="profitability-history-note">Se muestran las 100 más recientes. El CSV contiene todas las ventas del periodo.</p>}
          </div>
        ) : <p className="profitability-empty">No hay ventas pagadas, enviadas o entregadas en el periodo seleccionado.</p>}
      </section>
    </section>
  );
}

export default AdminProfitability;
