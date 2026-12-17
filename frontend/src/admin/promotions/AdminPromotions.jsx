import { useEffect, useMemo, useState } from 'react';
import { BadgePercent, Pencil, Plus, Trash2 } from 'lucide-react';
import { productService, promotionService } from '../../services/api';
import '../../styles/adminPromotions.css';

const dateInputValue = value => {
  const text = String(value ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const emptyForm = () => ({
  title: '',
  productId: '',
  bundleQuantity: '2',
  promotionPrice: '',
  startsAt: dateInputValue(),
  endsAt: dateInputValue(),
  isActive: true
});

export default function AdminPromotions() {
  const [products, setProducts] = useState([]);
  const [promotions, setPromotions] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const selectedProduct = products.find(product => String(product.id) === String(form.productId));
  const regularBundlePrice = useMemo(
    () => Number(selectedProduct?.price || 0) * (Number(form.bundleQuantity) || 0),
    [selectedProduct, form.bundleQuantity]
  );

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [productsResponse, promotionsResponse] = await Promise.all([
        productService.getAllAdmin(),
        promotionService.getAllAdmin()
      ]);
      if (!Array.isArray(productsResponse.data) || !Array.isArray(promotionsResponse.data)) {
        throw new Error('El servidor devolvió datos de promociones inválidos.');
      }
      setProducts(productsResponse.data);
      setPromotions(promotionsResponse.data);
    } catch (loadError) {
      console.error('Error cargando la gestión de promociones:', loadError);
      setError(loadError?.response?.data?.message || loadError.message || 'No se pudieron cargar las promociones.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const changeField = event => {
    const { name, value, type, checked } = event.target;
    setForm(current => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
  };

  const editPromotion = promotion => {
    setEditingId(promotion.id);
    setForm({
      title: promotion.title || '',
      productId: String(promotion.productId),
      bundleQuantity: String(promotion.bundleQuantity),
      promotionPrice: String(promotion.promotionPrice),
      startsAt: dateInputValue(promotion.startsAt),
      endsAt: dateInputValue(promotion.endsAt),
      isActive: Boolean(promotion.isActive)
    });
    setMessage('');
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const savePromotion = async event => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const payload = {
        ...form,
        productId: Number(form.productId),
        bundleQuantity: Number(form.bundleQuantity),
        promotionPrice: Number(form.promotionPrice)
      };
      if (editingId) {
        await promotionService.update(editingId, payload);
        setMessage('Promoción actualizada.');
      } else {
        await promotionService.create(payload);
        setMessage('Promoción creada y programada.');
      }
      resetForm();
      await loadData();
    } catch (saveError) {
      console.error('Error guardando promoción:', saveError);
      setError(saveError?.response?.data?.message || 'No se pudo guardar la promoción.');
    } finally {
      setSaving(false);
    }
  };

  const removePromotion = async promotion => {
    if (!window.confirm(`¿Eliminar la promoción “${promotion.title}”?`)) return;
    setError('');
    setMessage('');
    try {
      await promotionService.delete(promotion.id);
      if (String(editingId) === String(promotion.id)) resetForm();
      setMessage('Promoción eliminada.');
      await loadData();
    } catch (deleteError) {
      console.error('Error eliminando promoción:', deleteError);
      setError(deleteError?.response?.data?.message || 'No se pudo eliminar la promoción.');
    }
  };

  return (
    <section className="admin-promotions">
      <header className="admin-promotions-heading">
        <span className="admin-promotions-icon"><BadgePercent size={22} /></span>
        <div>
          <h2>Promociones</h2>
          <p>Programa paquetes por producto, controla sus fechas y publica ofertas que descuentan del inventario real.</p>
        </div>
      </header>

      {error && <div className="admin-promotion-alert is-error" role="alert">{error}</div>}
      {message && <div className="admin-promotion-alert is-success" role="status">{message}</div>}

      <form className="admin-promotion-form" onSubmit={savePromotion}>
        <div className="admin-promotion-form-heading">
          <h3>{editingId ? 'Editar promoción' : 'Crear promoción'}</h3>
          <p>Una promoción aplica a un solo producto y a una cantidad fija por paquete.</p>
        </div>
        <div className="admin-promotion-fields">
          <label>
            Nombre de temporada
            <input name="title" value={form.title} onChange={changeField} placeholder="Ej.: Especial de Navidad" maxLength={150} required />
          </label>
          <label>
            Producto
            <select name="productId" value={form.productId} onChange={changeField} required>
              <option value="">Selecciona un producto</option>
              {products.map(product => <option key={product.id} value={product.id}>{product.title}</option>)}
            </select>
          </label>
          <label>
            Unidades por paquete
            <input name="bundleQuantity" type="number" min="2" max="99" step="1" value={form.bundleQuantity} onChange={changeField} required />
          </label>
          <label>
            Precio total del paquete ($ COP)
            <input name="promotionPrice" type="number" min="1" step="1" value={form.promotionPrice} onChange={changeField} required />
          </label>
          <label>
            Vigente desde
            <input name="startsAt" type="date" value={form.startsAt} onChange={changeField} required />
          </label>
          <label>
            Vigente hasta
            <input name="endsAt" type="date" value={form.endsAt} onChange={changeField} required />
          </label>
        </div>
        {selectedProduct && (
          <p className="admin-promotion-price-hint">
            Precio regular por {form.bundleQuantity} unidades: <strong>${regularBundlePrice.toLocaleString('es-CO')}</strong>
            {Number(form.promotionPrice) > 0 && Number(form.promotionPrice) < regularBundlePrice && (
              <> · Ahorro real: <strong>${(regularBundlePrice - Number(form.promotionPrice)).toLocaleString('es-CO')}</strong></>
            )}
          </p>
        )}
        <label className="admin-promotion-active">
          <input name="isActive" type="checkbox" checked={form.isActive} onChange={changeField} />
          <span>Promoción activa</span>
        </label>
        <div className="admin-promotion-actions">
          <button type="submit" className="admin-promotion-save" disabled={saving}>
            {editingId ? <Pencil size={16} /> : <Plus size={17} />}
            {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear promoción'}
          </button>
          {editingId && <button type="button" className="admin-promotion-cancel" onClick={resetForm}>Cancelar edición</button>}
        </div>
      </form>

      <div className="admin-promotion-list-heading">
        <h3>Promociones programadas</h3>
        <span>{promotions.length} registradas</span>
      </div>
      {loading ? (
        <p className="admin-promotion-empty">Cargando promociones…</p>
      ) : promotions.length === 0 ? (
        <p className="admin-promotion-empty">Aún no hay promociones. Crea una para mostrarla en la sección “Promoción” de la página principal.</p>
      ) : (
        <div className="admin-promotion-list">
          {promotions.map(promotion => (
            <article className="admin-promotion-row" key={promotion.id}>
              <div className="admin-promotion-row-content">
                <strong>{promotion.title}</strong>
                <span>{promotion.bundleQuantity} × {promotion.product?.title || 'Producto eliminado'}</span>
                <small>
                  ${Number(promotion.promotionPrice).toLocaleString('es-CO')} · {new Date(promotion.startsAt).toLocaleDateString('es-CO', { timeZone: 'America/Bogota' })} – {new Date(promotion.endsAt).toLocaleDateString('es-CO', { timeZone: 'America/Bogota' })}
                </small>
              </div>
              <span className={`admin-promotion-status${promotion.isActive ? ' is-active' : ''}`}>
                {promotion.isActive ? 'Activa' : 'Pausada'}
              </span>
              <div className="admin-promotion-row-actions">
                <button type="button" onClick={() => editPromotion(promotion)} aria-label={`Editar ${promotion.title}`} title="Editar"><Pencil size={17} /></button>
                <button type="button" onClick={() => removePromotion(promotion)} aria-label={`Eliminar ${promotion.title}`} title="Eliminar"><Trash2 size={17} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
