import { useState } from 'react';
import { BadgePercent, Plus, ShoppingCart, X } from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { getStaticUrl } from '../services/api';
import { getProductSizes } from '../utils/productCatalog';
import { getVariantImageSources } from '../utils/productImagePresentation';

function PromotionCard({ promotion }) {
  const { addItem } = useCartStore();
  const product = promotion.product;
  const variants = Array.isArray(product?.attributes?.colorVariants) ? product.attributes.colorVariants : [];
  const bundleQuantity = Number(promotion.bundleQuantity);
  const availableVariants = variants.filter(variant => Number(variant.stock) > 0);
  const [selectedVariants, setSelectedVariants] = useState([]);
  const [variantToAdd, setVariantToAdd] = useState('');
  const selectedVariant = selectedVariants[0] || null;
  const sizeVariant = selectedVariant || availableVariants[0] || null;
  const sizes = getProductSizes(product, sizeVariant);
  const [selectedSize, setSelectedSize] = useState(sizes[0] || '');
  const promotionPrice = Number(promotion.promotionPrice);
  const selectionCounts = selectedVariants.reduce((counts, variant) => {
    if (variant?.name) counts.set(variant.name, (counts.get(variant.name) || 0) + 1);
    return counts;
  }, new Map());
  const stockAvailable = variants.length > 0
    ? selectedVariants.length === bundleQuantity && selectedVariants.every(variant =>
        Number(variant.stock) >= (selectionCounts.get(variant.name) || 1))
    : Number(product?.stock) >= bundleQuantity;
  const listPrice = Number(product?.price) * bundleQuantity;
  const galleryVariants = selectedVariants.length > 0
    ? selectedVariants.slice(0, 3)
    : [sizeVariant];
  const promotionImages = galleryVariants.map(variant => {
    const images = getVariantImageSources(product, variant)
      .map(image => getStaticUrl(typeof image === 'string' ? image : ''))
      .filter(Boolean);
    return images[0] || getStaticUrl('/images/logo.webp');
  });

  const addSelectedVariant = () => {
    const variant = variants.find(item => item.name === variantToAdd);
    if (!variant || selectedVariants.length >= bundleQuantity) return;
    const selectedCount = selectedVariants.filter(item => item.name === variant.name).length;
    if (selectedCount >= Number(variant.stock)) return;

    const nextVariants = [...selectedVariants, variant];
    setSelectedVariants(nextVariants);
    setVariantToAdd('');
    if (nextVariants.length === 1) {
      setSelectedSize(getProductSizes(product, variant)[0] || '');
    }
  };

  const removeSelectedVariant = index => {
    const nextVariants = selectedVariants.filter((_, variantIndex) => variantIndex !== index);
    setSelectedVariants(nextVariants);
    if (index === 0) {
      setSelectedSize(getProductSizes(product, nextVariants[0] || availableVariants[0] || null)[0] || '');
    }
  };

  const addPromotion = () => {
    if (variants.length > 0 && selectedVariants.length !== bundleQuantity) return;
    if (sizes.length > 0 && !selectedSize) return;

    const colorSelections = selectedVariants.map(variant => ({
      name: variant.name,
      hex: variant.hex,
      quantity: 1
    }));
    addItem(product, {
      quantity: bundleQuantity,
      color: selectedVariants[0]?.name || null,
      colorHex: selectedVariants[0]?.hex || null,
      colorSelections: colorSelections.length ? colorSelections : null,
      size: selectedSize || null,
      promotionId: promotion.id,
      promotionTitle: promotion.title,
      promotionPackageQuantity: bundleQuantity,
      promotionPackagePrice: promotionPrice,
      unitPrice: promotionPrice / bundleQuantity
    });
  };

  return (
    <article className="promotion-card">
      <div className="promotion-card-gallery" aria-label={`${bundleQuantity} unidades de ${product?.title}`}>
        {promotionImages.map((src, index) => (
          <img
            key={`${src}-${index}`}
            src={src}
            alt={index === 0 ? `${product?.title}, promoción de ${bundleQuantity} unidades` : ''}
            aria-hidden={index > 0}
            className={`promotion-card-product-image promotion-card-product-image--${index + 1}`}
            loading="lazy"
          />
        ))}
        <span className="promotion-card-quantity">×{bundleQuantity}</span>
      </div>
      <div className="promotion-card-content">
        <span className="promotion-card-eyebrow"><BadgePercent size={14} /> Oferta por tiempo limitado</span>
        <h3>{promotion.title}</h3>
        <p className="promotion-card-product-name">{product?.title}</p>
        {variants.length > 0 && (
          <div className="promotion-card-variant-picker">
            <span className="promotion-card-field-label">
              Elige colores <span>{selectedVariants.length}/{bundleQuantity}</span>
            </span>
            <div className="promotion-card-variant-controls">
              <select
                value={variantToAdd}
                onChange={event => setVariantToAdd(event.target.value)}
                aria-label={`Selecciona un color para el paquete de ${promotion.title}`}
              >
                <option value="">Seleccionar color</option>
                {variants.map(variant => {
                  const selectedCount = selectionCounts.get(variant.name) || 0;
                  const unavailable = selectedCount >= Number(variant.stock);
                  return (
                    <option key={variant.name} value={variant.name} disabled={unavailable}>
                      {variant.name}{unavailable ? ' · sin unidades disponibles' : ''}
                    </option>
                  );
                })}
              </select>
              <button
                type="button"
                className="promotion-card-variant-add"
                onClick={addSelectedVariant}
                disabled={!variantToAdd || selectedVariants.length >= bundleQuantity}
                aria-label="Añadir color al paquete"
                title="Añadir color al paquete"
              >
                <Plus size={16} aria-hidden="true" />
                <span>Añadir</span>
              </button>
            </div>
            {selectedVariants.length > 0 && (
              <ul className="promotion-card-selected-colors" aria-label="Colores del paquete">
                {selectedVariants.map((variant, index) => (
                  <li key={`${variant.name}-${index}`}>
                    <span className="promotion-card-color-dot" style={{ backgroundColor: variant.hex || '#cbd5e1' }} />
                    <span>{variant.name}</span>
                    <button
                      type="button"
                      onClick={() => removeSelectedVariant(index)}
                      aria-label={`Quitar color ${variant.name}`}
                      title={`Quitar ${variant.name}`}
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {sizes.length > 0 && (
          <label className="promotion-card-field">
            Talla del paquete
            <select value={selectedSize} onChange={event => setSelectedSize(event.target.value)} required>
              <option value="">Selecciona una talla</option>
              {sizes.map(size => <option key={size} value={size}>{size}</option>)}
            </select>
          </label>
        )}
        <div className="promotion-card-prices">
          <strong>${promotionPrice.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</strong>
          {listPrice > promotionPrice && (
            <del>${listPrice.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</del>
          )}
        </div>
        <p className="promotion-card-validity">
          Válida hasta {new Date(promotion.endsAt).toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Bogota' })}
        </p>
        <button
          type="button"
          className="promotion-card-add"
          onClick={addPromotion}
          disabled={!stockAvailable || (sizes.length > 0 && !selectedSize)}
        >
          <ShoppingCart size={16} />
          {variants.length > 0 && selectedVariants.length < bundleQuantity
            ? `Selecciona ${bundleQuantity - selectedVariants.length} color${bundleQuantity - selectedVariants.length === 1 ? '' : 'es'}`
            : !stockAvailable
              ? 'Sin stock suficiente'
              : 'Agregar paquete'}
        </button>
      </div>
    </article>
  );
}

export default PromotionCard;
