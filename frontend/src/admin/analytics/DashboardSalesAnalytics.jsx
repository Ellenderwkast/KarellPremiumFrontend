import { useMemo, useState } from 'react';
import { BarChart3, DollarSign, Minus, Package, ShoppingCart, TrendingDown, TrendingUp, Truck } from 'lucide-react';
import {
  channelKey,
  formatCurrency,
  formatPeriodRange,
  getOrderProductRevenue,
  getOrderShippingRevenue,
  getOrderTotalRevenue,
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

function DashboardSalesAnalytics({ orders }) {
  const [period, setPeriod] = useState('month');
  const [periodValue, setPeriodValue] = useState(currentMonthValue);
  const [channel, setChannel] = useState('all');

  const analytics = useMemo(() => {
    const bounds = getPeriodBounds(period, periodValue);
    const safeOrders = (Array.isArray(orders) ? orders : []).filter(order => (
      RECOGNIZED_SALE_STATUSES.has(order?.status)
    ));
    const inPeriod = (order, start, end) => {
      const createdAt = parseAdminDate(order?.createdAt);
      return createdAt && createdAt >= start && createdAt < end;
    };
    const filteredOrders = safeOrders.filter(order => channel === 'all' || channelKey(order) === channel);
    const summarize = (start, end) => {
      const selected = filteredOrders.filter(order => inPeriod(order, start, end));
      return {
        orders: selected.length,
        revenue: selected.reduce((sum, order) => sum + getOrderTotalRevenue(order), 0),
        productsRevenue: selected.reduce((sum, order) => sum + getOrderProductRevenue(order), 0),
        shippingRevenue: selected.reduce((sum, order) => sum + getOrderShippingRevenue(order), 0),
        channels: SALES_CHANNELS.map(item => {
          const matching = selected.filter(order => channelKey(order) === item.key);
          return {
            ...item,
            orders: matching.length,
            revenue: matching.reduce((sum, order) => sum + getOrderTotalRevenue(order), 0),
            productsRevenue: matching.reduce((sum, order) => sum + getOrderProductRevenue(order), 0),
            shippingRevenue: matching.reduce((sum, order) => sum + getOrderShippingRevenue(order), 0)
          };
        })
      };
    };

    return {
      bounds,
      current: summarize(bounds.start, bounds.end),
      previous: summarize(bounds.previousStart, bounds.previousEnd)
    };
  }, [orders, period, periodValue, channel]);

  const updatePeriod = nextPeriod => {
    setPeriod(nextPeriod);
    if (nextPeriod === 'month') setPeriodValue(currentMonthValue());
    else if (nextPeriod === 'year') setPeriodValue(String(new Date().getFullYear()));
    else setPeriodValue(todayInputValue());
  };

  const periodInputType = period === 'month' ? 'month' : period === 'year' ? 'number' : 'date';
  const revenueChange = analytics.current.revenue - analytics.previous.revenue;
  const comparisonDirection = revenueChange > 0 ? 'positive' : revenueChange < 0 ? 'negative' : 'neutral';
  const comparisonLabel = revenueChange > 0 ? 'Aumentó' : revenueChange < 0 ? 'Disminuyó' : 'Sin variación';

  return (
    <section className="dash-sales-analytics" aria-labelledby="dash-sales-analytics-title">
      <header className="dash-sales-analytics-header">
        <div>
          <div className="dash-sales-analytics-title" id="dash-sales-analytics-title">
            <BarChart3 size={19} aria-hidden="true" />
            Análisis histórico de ventas
          </div>
          <p>Compara ventas cobradas por periodo y canal. Los pedidos pendientes no se incluyen en los ingresos.</p>
        </div>
        <div className="dash-sales-analytics-filters">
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
            <span>Canal</span>
            <select value={channel} onChange={event => setChannel(event.target.value)}>
              <option value="all">Todos</option>
              {SALES_CHANNELS.map(item => <option value={item.key} key={item.key}>{item.label}</option>)}
            </select>
          </label>
        </div>
      </header>

      <div className="dash-sales-periods">
        <article className="dash-sales-period-card is-current">
          <div className="dash-sales-period-heading">
            <div>
              <span>Periodo seleccionado</span>
              <strong>{formatPeriodRange(analytics.bounds.start, analytics.bounds.end)}</strong>
            </div>
            <span className="dash-sales-period-badge is-current">Actual</span>
          </div>
          <div className="dash-sales-period-stats">
            <div className="dash-sales-period-stat is-orders">
              <span className="dash-sales-period-stat-icon"><ShoppingCart size={17} aria-hidden="true" /></span>
              <span><small>Pedidos</small><b>{analytics.current.orders}</b></span>
            </div>
            <div className="dash-sales-period-stat is-total">
              <span className="dash-sales-period-stat-icon"><DollarSign size={17} aria-hidden="true" /></span>
              <span><small>Total cobrado <em>incluye envío</em></small><b>{formatCurrency(analytics.current.revenue)}</b></span>
            </div>
            <div className="dash-sales-period-stat is-products">
              <span className="dash-sales-period-stat-icon"><Package size={17} aria-hidden="true" /></span>
              <span><small>Ingreso por productos <em>sin envío</em></small><b>{formatCurrency(analytics.current.productsRevenue)}</b></span>
            </div>
            <div className="dash-sales-period-stat is-shipping">
              <span className="dash-sales-period-stat-icon"><Truck size={17} aria-hidden="true" /></span>
              <span><small>Envío cobrado <em>separado</em></small><b>{formatCurrency(analytics.current.shippingRevenue)}</b></span>
            </div>
          </div>
        </article>
        <article className="dash-sales-period-card">
          <div className="dash-sales-period-heading">
            <div>
              <span>Periodo anterior</span>
              <strong>{formatPeriodRange(analytics.bounds.previousStart, analytics.bounds.previousEnd)}</strong>
            </div>
            <span className="dash-sales-period-badge">Comparación</span>
          </div>
          <div className="dash-sales-period-stats">
            <div className="dash-sales-period-stat is-orders">
              <span className="dash-sales-period-stat-icon"><ShoppingCart size={17} aria-hidden="true" /></span>
              <span><small>Pedidos</small><b>{analytics.previous.orders}</b></span>
            </div>
            <div className="dash-sales-period-stat is-total">
              <span className="dash-sales-period-stat-icon"><DollarSign size={17} aria-hidden="true" /></span>
              <span><small>Total cobrado <em>incluye envío</em></small><b>{formatCurrency(analytics.previous.revenue)}</b></span>
            </div>
            <div className="dash-sales-period-stat is-products">
              <span className="dash-sales-period-stat-icon"><Package size={17} aria-hidden="true" /></span>
              <span><small>Ingreso por productos <em>sin envío</em></small><b>{formatCurrency(analytics.previous.productsRevenue)}</b></span>
            </div>
            <div className="dash-sales-period-stat is-shipping">
              <span className="dash-sales-period-stat-icon"><Truck size={17} aria-hidden="true" /></span>
              <span><small>Envío cobrado <em>separado</em></small><b>{formatCurrency(analytics.previous.shippingRevenue)}</b></span>
            </div>
          </div>
        </article>
      </div>

      <div className={`dash-sales-comparison is-${comparisonDirection}`} role="status">
        <span className="dash-sales-comparison-icon" aria-hidden="true">
          {revenueChange > 0 ? <TrendingUp size={21} /> : revenueChange < 0 ? <TrendingDown size={21} /> : <Minus size={21} />}
        </span>
        <span className="dash-sales-comparison-copy">
          <small>Variación del total cobrado</small>
          <strong>{comparisonLabel} {formatCurrency(Math.abs(revenueChange))}</strong>
          <em>Frente al periodo anterior · incluye envío</em>
        </span>
      </div>

      <div className="dash-sales-channel-table-wrap">
        <table className="dash-sales-channel-table">
          <thead>
            <tr>
              <th>Canal</th>
              <th>Ventas cobradas</th>
              <th>Productos · periodo</th>
              <th>Envíos · periodo</th>
              <th>Total periodo</th>
              <th>Total anterior</th>
              <th>Variación</th>
            </tr>
          </thead>
          <tbody>
            {analytics.current.channels
              .filter(item => channel === 'all' || item.key === channel)
              .map(item => {
                const previous = analytics.previous.channels.find(row => row.key === item.key);
                const change = item.revenue - (previous?.revenue || 0);
                return (
                  <tr key={item.key}>
                    <td>{item.label}</td>
                    <td>{item.orders}</td>
                    <td>{formatCurrency(item.productsRevenue)}</td>
                    <td>{formatCurrency(item.shippingRevenue)}</td>
                    <td>{formatCurrency(item.revenue)}</td>
                    <td>{formatCurrency(previous?.revenue || 0)}</td>
                    <td className={change > 0 ? 'is-positive' : change < 0 ? 'is-negative' : ''}>
                      {change > 0 ? '+' : ''}{formatCurrency(change)}
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default DashboardSalesAnalytics;
