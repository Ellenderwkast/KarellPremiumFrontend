import { useState } from 'react';
import { BadgePercent, Plus, ShoppingCart, X } from 'lucide-react';
import { useCartStore } from '../store/cartStore';
import { getStaticUrl } from '../services/api';
import { getProductSizes } from '../utils/productCatalog';
import { getVariantImageSources } from '../utils/productImagePresentation';

function PromotionCard({ promotion }) {
  const { addItem } = useCartStore();
  const alreadyInCart = useCartStore(state =>
    state.items.some(item => String(item.promotionId || '') === String(promotion.id))
  );
  const product = promotion.product;
  const variants = Array.isArray(product?.attributes?.colorVariants) ? product.attributes.colorVariants : [];
  const bundleQuantity = Math.max(1, Math.trunc(Number(promotion.bundleQuantity) || 1));
  const availableVariants = variants.filter(variant => Number(variant.stock) > 0);
  const [selectedVariants, setSelectedVariants] = useState(() => {
    const selections = [];
    const counts = new Map();
    let cursor = 0;

    while (selections.length < bundleQuantity && availableVariants.length > 0) {
      let candidateIndex = -1;
      for (let offset = 0; offset < availableVariants.length; offset += 1) {
        const index = (cursor + offset) % availableVariants.length;
        const variant = availableVariants[index];
        if ((counts.get(variant.name) || 0) < Number(variant.stock)) {
          candidateIndex = index;
          break;
        }
      }

      if (candidateIndex < 0) break;
      const variant = availableVariants[candidateIndex];
      selections.push({
        ...variant,
        size: getProductSizes(product, variant)[0] || ''
      });
      counts.set(variant.name, (counts.get(variant.name) || 0) + 1);
      cursor = (candidateIndex + 1) % availableVariants.length;
    }

    return selections;
  });
  const [variantToAdd, setVariantToAdd] = useState('');
  const selectedVariant = selectedVariants[0] || null;
  const globalSizes = variants.length === 0 ? getProductSizes(product) : [];
  const [selectedSize, setSelectedSize] = useState(globalSizes[0] || '');
  const promotionPrice = Number(promotion.promotionPrice);
  const selectionCounts = selectedVariants.reduce((counts, variant) => {
    if (variant?.name) counts.set(variant.name, (counts.get(variant.name) || 0) + 1);
    return counts;
  }, new Map());
  const stockAvailable = variants.length > 0
    ? selectedVariants.length === bundleQuantity && selectedVariants.every(variant =>
        Number(variant.stock) >= (selectionCounts.get(variant.name) || 1))
    : Number(product?.stock) >= bundleQuantity;
  const missingVariantSize = selectedVariants.some(variant =>
    getProductSizes(product, variant).length > 0 && !variant.size);
  const listPrice = Number(product?.price) * bundleQuantity;
  const galleryVariants = selectedVariants.length > 0
    ? selectedVariants.slice(0, 3)
    : [availableVariants[0] || null];
  const getVariantSelectionImage = (variant, index) => {
    const imageSources = getVariantImageSources(product, variant)
      .map(image => getStaticUrl(image))
      .filter(Boolean);
    const colorImageIndex = selectedVariants
      .slice(0, index)
      .filter(selected => selected?.name === variant?.name)
      .length;
    return imageSources[colorImageIndex % Math.max(1, imageSources.length)] ||
      imageSources[0] ||
      getStaticUrl('/images/logo.webp');
  };
  const promotionImages = galleryVariants.map(getVariantSelectionImage);

  const addSelectedVariant = () => {
    const variant = variants.find(item => item.name === variantToAdd);
    if (!variant || selectedVariants.length >= bundleQuantity) return;
    const selectedCount = selectedVariants.filter(item => item.name === variant.name).length;
    if (selectedCount >= Number(variant.stock)) return;

    setSelectedVariants(current => [
      ...current,
      { ...variant, size: getProductSizes(product, variant)[0] || '' }
    ]);
    setVariantToAdd('');
  };

  const removeSelectedVariant = index => {
    setSelectedVariants(current => current.filter((_, variantIndex) => variantIndex !== index));
  };

  const updateVariantSize = (index, size) => {
    setSelectedVariants(current => current.map((variant, variantIndex) =>
      variantIndex === index ? { ...variant, size } : variant
    ));
  };

  const addPromotion = () => {
    if (alreadyInCart) return;
    if (variants.length > 0 && (selectedVariants.length !== bundleQuantity || missingVariantSize)) return;
    if (globalSizes.length > 0 && !selectedSize) return;

    const colorSelections = selectedVariants.map((variant, index) => ({
      name: variant.name,
      hex: variant.hex,
      quantity: 1,
      size: variant.size || null,
      image: getVariantSelectionImage(variant, index)
    }));
    addItem(product, {
      quantity: bundleQuantity,
      color: selectedVariants[0]?.name || null,
      colorHex: selectedVariants[0]?.hex || null,
      colorSelections: colorSelections.length ? colorSelections : null,
      size: variants.length === 0 ? selectedSize || null : null,
      promotionId: promotion.id,
      promotionTitle: promotion.title,
      promotionPackageQuantity: bundleQuantity,
      promotionPackagePrice: promotionPrice,
      unitPrice: promotionPrice / bundleQuantity
    });
  };

  const missingColors = variants.length > 0 && selectedVariants.length < bundleQuantity;
  const missingGlobalSize = globalSizes.length > 0 && !selectedSize;
  const canAddPromotion = stockAvailable && !missingVariantSize && !missingGlobalSize;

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
              <ul className="promotion-card-selected-colors" aria-label="Variantes del paquete">
                {selectedVariants.map((variant, index) => {
                  const variantSizes = getProductSizes(product, variant);
                  return (
                    <li
                      key={`${variant.name}-${index}`}
                      className={variantSizes.length > 0 ? 'has-size' : ''}
                    >
                      <span className="promotion-card-color-name">
                        <span className="promotion-card-color-dot" style={{ backgroundColor: variant.hex || '#cbd5e1' }} />
                        <span>{variant.name}</span>
                      </span>
                      {variantSizes.length > 0 && (
                        <select
                          className="promotion-card-unit-size"
                          value={variant.size || ''}
                          onChange={event => updateVariantSize(index, event.target.value)}
                          aria-label={`Talla de la unidad ${index + 1}, color ${variant.name}`}
                        >
                          <option value="">Talla</option>
                          {variantSizes.map(size => <option key={size} value={size}>{size}</option>)}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={() => removeSelectedVariant(index)}
                        aria-label={`Quitar color ${variant.name}`}
                        title={`Quitar ${variant.name}`}
                      >
                        <X size={13} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
        {globalSizes.length > 0 && (
          <label className="promotion-card-field">
            Talla
            <select value={selectedSize} onChange={event => setSelectedSize(event.target.value)} required>
              <option value="">Selecciona una talla</option>
              {globalSizes.map(size => <option key={size} value={size}>{size}</option>)}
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
          disabled={!canAddPromotion || alreadyInCart}
        >
          <ShoppingCart size={16} />
          {alreadyInCart
            ? 'Paquete en el carrito'
            : missingColors
            ? `Selecciona ${bundleQuantity - selectedVariants.length} color${bundleQuantity - selectedVariants.length === 1 ? '' : 'es'}`
            : missingVariantSize || missingGlobalSize
              ? 'Selecciona la talla'
              : !stockAvailable
                ? 'Sin stock suficiente'
                : 'Agregar paquete'}
        </button>
      </div>
    </article>
  );
}

export default PromotionCard;
