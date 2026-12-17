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
  const [selectedColor, setSelectedColor] = useState(() => variants.find(variant => Number(variant.stock) >= Number(promotion.bundleQuantity)) || variants[0] || null);
  const selectedVariant = variants.find(variant => variant.name === selectedColor?.name) || variants[0] || null;
  const sizes = getProductSizes(product, selectedVariant);
  const [selectedSize, setSelectedSize] = useState(sizes[0] || '');
  const bundleQuantity = Number(promotion.bundleQuantity);
  const promotionPrice = Number(promotion.promotionPrice);
  const stock = Number(selectedVariant ? selectedVariant.stock : product?.stock) || 0;
  const listPrice = Number(product?.price) * bundleQuantity;
  const images = getVariantImageSources(product, selectedVariant)
    .map(image => getStaticUrl(typeof image === 'string' ? image : ''))
    .filter(Boolean);
  const promotionImages = Array.from(
    { length: Math.min(3, bundleQuantity) },
    (_, index) => images.length ? images[index % images.length] : getStaticUrl('/images/logo.webp')
  );

  const handleColorChange = event => {
    const variant = variants.find(item => item.name === event.target.value) || null;
    setSelectedColor(variant);
    setSelectedSize(getProductSizes(product, variant)[0] || '');
  };

  const addPromotion = () => {
    if (sizes.length > 0 && !selectedSize) return;
    addItem(product, {
      quantity: bundleQuantity,
      color: selectedVariant?.name || null,
      colorHex: selectedVariant?.hex || null,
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
        {variants.length > 0 && (
          <label className="promotion-card-field">
            Color
            <select value={selectedVariant?.name || ''} onChange={handleColorChange}>
              {variants.map(variant => (
                <option key={variant.name} value={variant.name} disabled={Number(variant.stock) < bundleQuantity}>
                  {variant.name}{Number(variant.stock) < bundleQuantity ? ' · stock insuficiente' : ''}
                </option>
              ))}
            </select>
          </label>
        )}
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
        <button type="button" className="promotion-card-add" onClick={addPromotion} disabled={stock < bundleQuantity || (sizes.length > 0 && !selectedSize)}>
          <ShoppingCart size={17} />
          {stock < bundleQuantity ? 'Sin stock suficiente' : 'Agregar paquete'}
        </button>
      </div>
    </article>
  );
}

export default PromotionCard;
