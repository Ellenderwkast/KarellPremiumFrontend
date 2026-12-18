import { useState } from 'react';
import { BadgePercent, ShoppingCart } from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { getStaticUrl } from '../services/api';
import { getProductSizes } from '../utils/productCatalog';
import { getVariantImageSources } from '../utils/productImagePresentation';

function PromotionCard({ promotion }) {
  const { addItem } = useCartStore();
  const product = promotion.product;
  const variants = Array.isArray(product?.attributes?.colorVariants) ? product.attributes.colorVariants : [];
  const bundleQuantity = Number(promotion.bundleQuantity);
  const [selectedVariants, setSelectedVariants] = useState(() => {
    const available = variants.filter(variant => Number(variant.stock) > 0);
    return Array.from({ length: bundleQuantity }, (_, index) => available[index % Math.max(1, available.length)] || available[0] || null);
  });
  const selectedVariant = selectedVariants[0] || null;
  const sizes = getProductSizes(product, selectedVariant);
  const [selectedSize, setSelectedSize] = useState(sizes[0] || '');
  const promotionPrice = Number(promotion.promotionPrice);
  const selectionCounts = selectedVariants.reduce((counts, variant) => {
    if (variant?.name) counts.set(variant.name, (counts.get(variant.name) || 0) + 1);
    return counts;
  }, new Map());
  const stockAvailable = variants.length > 0
    ? selectedVariants.every(variant => {
        if (!variant) return false;
        return Number(variant.stock) >= (selectionCounts.get(variant.name) || 1);
      })
    : Number(product?.stock) >= bundleQuantity;
  const listPrice = Number(product?.price) * bundleQuantity;
  const promotionImages = selectedVariants.slice(0, 3).map(variant => {
    const images = getVariantImageSources(product, variant)
      .map(image => getStaticUrl(typeof image === 'string' ? image : ''))
      .filter(Boolean);
    return images[0] || getStaticUrl('/images/logo.webp');
  });

  const handleColorChange = (index, event) => {
    const variant = variants.find(item => item.name === event.target.value) || null;
    setSelectedVariants(current => current.map((item, itemIndex) => itemIndex === index ? variant : item));
    setSelectedSize(getProductSizes(product, variant)[0] || '');
  };

  const addPromotion = () => {
    if (selectedVariants.some(variant => !variant) || (sizes.length > 0 && !selectedSize)) return;
    const colorSelections = selectedVariants.map(variant => ({
      name: variant.name,
      hex: variant.hex,
      quantity: 1
    }));
    addItem(product, {
      quantity: bundleQuantity,
      color: selectedVariants[0]?.name || null,
      colorHex: selectedVariants[0]?.hex || null,
      colorSelections,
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
        <span className="promotion-card-eyebrow"><BadgePercent size={15} /> Promoción por tiempo limitado</span>
        <h3>{promotion.title}</h3>
        <p className="promotion-card-product-name">{product?.title}</p>
        {variants.length > 0 && selectedVariants.map((variant, index) => (
          <label className="promotion-card-field" key={`promotion-color-${index}`}>
            Color {index + 1}
            <select value={variant?.name || ''} onChange={event => handleColorChange(index, event)}>
              <option value="">Selecciona un color</option>
              {variants.map(option => {
                const countWithoutCurrent = selectedVariants.reduce((count, item, itemIndex) =>
                  itemIndex !== index && item?.name === option.name ? count + 1 : count, 0);
                const unavailable = Number(option.stock) < countWithoutCurrent + 1;
                return (
                  <option key={option.name} value={option.name} disabled={unavailable}>
                    {option.name}{unavailable ? ' · stock insuficiente' : ''}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
        {sizes.length > 0 && (
          <label className="promotion-card-field">
            Talla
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
        <button type="button" className="promotion-card-add" onClick={addPromotion} disabled={!stockAvailable || selectedVariants.some(variant => !variant) || (sizes.length > 0 && !selectedSize)}>
          <ShoppingCart size={17} />
          {!stockAvailable ? 'Sin stock suficiente' : 'Agregar paquete'}
        </button>
      </div>
    </article>
  );
}

export default PromotionCard;
