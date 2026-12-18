import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { getStaticUrl } from '../services/api';

const getColorQuantityInCart = (item, colorName) => {
  if (Array.isArray(item.colorSelections) && item.colorSelections.length > 0) {
    return item.colorSelections
      .filter(selection => selection.name === colorName)
      .reduce((total, selection) => total + (Number(selection.quantity) || 1), 0);
  }

  return item.color === colorName ? Number(item.quantity) || 0 : 0;
};

export const useCartStore = create(
  persist(
    set => ({
      items: [],
      // addItem accepts product plus options { quantity, color }
      addItem: (product, options = {}) =>
        set(state => {
          const quantity = options.quantity && options.quantity > 0 ? options.quantity : 1;
          const promotionId = options.promotionId ? String(options.promotionId) : null;
          const promotionPackageQuantity = promotionId
            ? Math.max(2, Number(options.promotionPackageQuantity) || 2)
            : 1;
          if (promotionId && quantity % promotionPackageQuantity !== 0) return state;
          if (promotionId && (
            quantity !== promotionPackageQuantity ||
            state.items.some(item => String(item.promotionId || '') === promotionId)
          )) return state;
          const colorSelections = Array.isArray(options.colorSelections)
            ? options.colorSelections
                .map(selection => ({
                  name: String(selection?.name || '').trim(),
                  hex: String(selection?.hex || '').trim(),
                  quantity: Math.max(1, Number(selection?.quantity) || 1),
                  size: String(selection?.size || '').trim() || null,
                  image: typeof selection?.image === 'string'
                    ? getStaticUrl(selection.image)
                    : null
                }))
                .filter(selection => selection.name)
            : null;
          if (promotionId && colorSelections?.length) {
            const selectionCounts = colorSelections.reduce((counts, selection) => {
              counts.set(selection.name, (counts.get(selection.name) || 0) + selection.quantity);
              return counts;
            }, new Map());
            const selectionKey = colorSelections
              .map(selection => `${selection.name}::${selection.size || ''}`)
              .join('>');
            const productKey = `${product.id}::colors:${selectionKey}`;
            const key = `promotion:${promotionId}::${productKey}`;
            const existingItem = state.items.find(item => item.key === key);
            const variants = Array.isArray(product.attributes?.colorVariants)
              ? product.attributes.colorVariants
              : [];
            const selectedVariants = colorSelections.map(selection =>
              variants.find(variant => String(variant?.name || '') === selection.name)
            );
            if (selectedVariants.some(variant => !variant)) return state;
            const availablePackageCount = Math.min(
              ...colorSelections.map(selection => {
                const variant = selectedVariants.find(item => item.name === selection.name);
                const count = selectionCounts.get(selection.name) || 1;
                const usedElsewhere = state.items
                  .filter(item => item.key !== key && String(item.id) === String(product.id))
                  .reduce((total, item) => total + getColorQuantityInCart(item, selection.name), 0);
                return Math.floor((Math.max(0, Number(variant.stock) || 0) - usedElsewhere) / count);
              })
            );
            const maxAllowed = availablePackageCount * promotionPackageQuantity;
            const requestedQuantity = existingItem
              ? existingItem.quantity + quantity
              : quantity;
            if (existingItem && maxAllowed < existingItem.quantity) return state;
            const cappedQuantity = Math.min(requestedQuantity, maxAllowed);
            if (cappedQuantity <= 0) return state;
            const acceptedPackages = Math.max(
              0,
              Math.floor((cappedQuantity - (existingItem?.quantity || 0)) / promotionPackageQuantity)
            );
            const nextColorSelections = (existingItem?.colorSelections || [])
              .map(selection => ({ ...selection }));
            colorSelections.forEach(selection => {
              const addedQuantity = selection.quantity * acceptedPackages;
              if (!addedQuantity) return;
              const matchingSelection = nextColorSelections.find(item =>
                item.name === selection.name &&
                item.hex === selection.hex &&
                item.size === selection.size
              );
              if (matchingSelection) {
                matchingSelection.quantity += addedQuantity;
              } else {
                nextColorSelections.push({ ...selection, quantity: addedQuantity });
              }
            });
            const primaryVariant = selectedVariants[0];
            const primaryImage = getStaticUrl(
              Array.isArray(primaryVariant?.images)
                ? primaryVariant.images.find(Boolean)
                : primaryVariant?.image || product.image || product.attributes?.image || ''
            );
            const size = options.size ? String(options.size).trim() : null;
            const nextItem = {
              key,
              id: product.id,
              title: product.title || product.name || '',
              price: Number(options.unitPrice) || 0,
              promotionId,
              promotionTitle: String(options.promotionTitle || 'Promoción'),
              promotionPackageQuantity,
              promotionPackagePrice: Number(options.promotionPackagePrice) || 0,
              image: primaryImage,
              color: primaryVariant?.name || null,
              colorHex: primaryVariant?.hex || null,
              colorSelections: nextColorSelections,
              size,
              stock: Number(product.stock ?? 0),
              quantity: cappedQuantity,
              attributes: product.attributes || {}
            };
            return {
              items: existingItem
                ? state.items.map(item => item.key === key
                  ? { ...item, quantity: cappedQuantity, colorSelections: nextColorSelections }
                  : item)
                : [...state.items, nextItem]
            };
          }
          // If no color provided but product has colorVariants, default to the first variant
          const rawColorVariants = Array.isArray(product.attributes?.colorVariants)
            ? product.attributes.colorVariants
            : [];
          const defaultVariant = rawColorVariants.length > 0 ? rawColorVariants[0] : null;
          const color = options.color || (defaultVariant ? defaultVariant.name : null);
          const colorHex = options.colorHex || (defaultVariant ? defaultVariant.hex : null);

          // Determinar la imagen correcta según el color seleccionado
          let itemImage = product.image || product.attributes?.image || null;
          // Helper: extraer string de imagen si viene como objeto y convertir a URL estática
          const extractImageString = (v) => {
            if (!v) return null;
            if (typeof v === 'string') return v.trim() || null;
            if (typeof v === 'object') {
              if (typeof v.url === 'string' && v.url.trim()) return v.url.trim();
              if (typeof v.path === 'string' && v.path.trim()) return v.path.trim();
              if (typeof v.image === 'string' && v.image.trim()) return v.image.trim();
              const vals = Object.values(v).filter(x => typeof x === 'string' && x.trim());
              if (vals.length === 1) return vals[0].trim();
            }
            return null;
          };
          if (itemImage) {
            const s = extractImageString(itemImage);
            if (s) itemImage = getStaticUrl(s);
            else if (typeof itemImage === 'string') itemImage = getStaticUrl(itemImage);
            else itemImage = null;
          }
          if (color && product.attributes?.colorVariants) {
            const colorVariant = product.attributes.colorVariants.find(v => v.name === color);
            if (colorVariant) {
              const img =
                (Array.isArray(colorVariant.images) && colorVariant.images.find(Boolean)) ||
                colorVariant.image ||
                null;
              if (img) {
                const s = extractImageString(img);
                itemImage = s ? getStaticUrl(s) : null;
              }
            }
          }

          const size = options.size ? String(options.size).trim() : null;
          const productKey = size
            ? `${product.id}::${color}::size:${size}`
            : `${product.id}::${color}`;
          // Keep the legacy key for non-sized items and separate each clothing size.
          const key = promotionId ? `promotion:${promotionId}::${productKey}` : productKey;
          const existingItem = state.items.find(item => item.key === key);
          let available = Number(product.stock ?? 0);
          if (color && Array.isArray(product.attributes?.colorVariants)) {
            const v = product.attributes.colorVariants.find(cv => (cv?.name || '').toString() === String(color));
            if (v) available = Number(v.stock ?? 0);
          }
          const otherQuantity = state.items
            .filter(item =>
              item.key !== key &&
              String(item.id) === String(product.id) &&
              String(item.color || '') === String(color || '')
            )
            .reduce((total, item) => total + (Number(item.quantity) || 0), 0);
          const maxQuantityForKey = Math.max(0, available - otherQuantity);
          if (existingItem) {
            const requestedQuantity = existingItem.quantity + quantity;
            const maxAllowed = promotionId
              ? Math.floor(maxQuantityForKey / promotionPackageQuantity) * promotionPackageQuantity
              : maxQuantityForKey;
            const newQty = promotionId
              ? (requestedQuantity <= maxAllowed ? requestedQuantity : existingItem.quantity)
              : Math.min(requestedQuantity, maxAllowed);
            return {
              items: state.items
                .map(item => (item.key === key ? { ...item, quantity: newQty } : item))
                .filter(item => item.quantity > 0)
            };
          }
          const cappedQuantity = promotionId
            ? (quantity <= Math.floor(maxQuantityForKey / promotionPackageQuantity) * promotionPackageQuantity ? quantity : 0)
            : Math.min(quantity, maxQuantityForKey);
          if (cappedQuantity <= 0) return state;
          const newItem = {
            key,
            id: product.id,
            title: product.title || product.name || '',
            price: options.unitPrice == null ? Number(product.price) || 0 : Number(options.unitPrice),
            promotionId,
            promotionTitle: promotionId ? String(options.promotionTitle || 'Promoción') : null,
            promotionPackageQuantity: promotionId ? promotionPackageQuantity : null,
            promotionPackagePrice: promotionId ? Number(options.promotionPackagePrice) || 0 : null,
            image: itemImage,
            color,
            colorHex,
            size,
            stock: Number(product.stock ?? 0),
            quantity: cappedQuantity,
            // Dimensiones y peso reales
            alto: product.attributes?.alto || product.attributes?.height || null,
            ancho: product.attributes?.ancho || product.attributes?.width || null,
            largo: product.attributes?.largo || product.attributes?.length || null,
            peso: product.attributes?.peso || product.attributes?.weight || null,
            attributes: product.attributes || {}
          };
          return { items: [...state.items, newItem] };
        }),
      removeItem: key =>
        set(state => ({
          items: state.items.filter(item => item.key !== key)
        })),
      updateQuantity: (key, quantity) =>
        set(state => {
          const targetItem = state.items.find(item => item.key === key);
          if (!targetItem) return state;
          if (targetItem.promotionId) return state;
          if (Array.isArray(targetItem.colorSelections) && targetItem.colorSelections.length > 0) {
            const packageQuantity = Number(targetItem.promotionPackageQuantity) || 1;
            const variants = Array.isArray(targetItem.attributes?.colorVariants)
              ? targetItem.attributes.colorVariants
              : [];
            const counts = targetItem.colorSelections.reduce((map, selection) => {
              map.set(selection.name, (map.get(selection.name) || 0) + (Number(selection.quantity) || 1));
              return map;
            }, new Map());
            const maxPackageCount = Math.min(
              ...targetItem.colorSelections.map(selection => {
                const variant = variants.find(item => item.name === selection.name);
                const usedElsewhere = state.items
                  .filter(item => item.key !== key && String(item.id) === String(targetItem.id))
                  .reduce((total, item) => total + getColorQuantityInCart(item, selection.name), 0);
                return Math.floor((Math.max(0, Number(variant?.stock) || 0) - usedElsewhere) / (counts.get(selection.name) || 1));
              })
            );
            const maxQuantity = Math.max(0, maxPackageCount * packageQuantity);
            const aligned = Math.round(Math.max(packageQuantity, Number(quantity) || packageQuantity) / packageQuantity) * packageQuantity;
            const packageAlignedQty = Math.min(aligned, maxQuantity);
            const packageMultiplier = packageAlignedQty / packageQuantity;
            const colorSelections = targetItem.colorSelections.map(selection => ({
              ...selection,
              quantity: (Number(selection.quantity) || 1) * packageMultiplier
            }));
            return {
              items: state.items
                .map(item => item.key === key
                  ? { ...item, quantity: packageAlignedQty, colorSelections }
                  : item)
                .filter(item => item.quantity > 0)
            };
          }
          const variants = Array.isArray(targetItem.attributes?.colorVariants)
            ? targetItem.attributes.colorVariants
            : [];
          const selectedVariant = targetItem.color
            ? variants.find(variant => String(variant?.name || '') === String(targetItem.color))
            : null;
          const available = Number(selectedVariant ? selectedVariant.stock ?? 0 : targetItem.stock);
          const otherQuantity = state.items
            .filter(item =>
              item.key !== key &&
              String(item.id) === String(targetItem.id) &&
              String(item.color || '') === String(targetItem.color || '')
            )
            .reduce((total, item) => total + (Number(item.quantity) || 0), 0);
          const maxQuantity = Number.isFinite(available)
            ? Math.max(0, available - otherQuantity)
            : Number.POSITIVE_INFINITY;
          const newQty = Math.min(Math.max(1, Number(quantity) || 1), maxQuantity);
          const packageQuantity = Number(targetItem.promotionPackageQuantity) || 1;
          const packageAlignedQty = packageQuantity > 1
            ? Math.min(
                Math.max(packageQuantity, Math.round(newQty / packageQuantity) * packageQuantity),
                Math.floor(maxQuantity / packageQuantity) * packageQuantity
              )
            : newQty;
          return {
            items: state.items
              .map(item => (item.key === key ? { ...item, quantity: packageAlignedQty } : item))
              .filter(item => item.quantity > 0)
          };
        }),
      clearCart: () => set({ items: [] }),
      getTotal: () => {
        const state = useCartStore.getState();
        return state.items.reduce((total, item) => total + item.price * item.quantity, 0);
      }
    }),
    {
      name: 'cart-storage',
      version: 3,
      migrate: (persistedState, version) => {
        const state = persistedState && typeof persistedState === 'object' ? persistedState : { items: [] };
        const items = Array.isArray(state.items) ? state.items : [];

        const migratedItems = items.map((it) => {
          const rawPrice = Number(it?.price || 0);
          // Compatibilidad histórica: precios guardados como "80" en vez de "80000".
          const price = Number.isFinite(rawPrice) && rawPrice > 0 && rawPrice < 1000 ? rawPrice * 1000 : rawPrice;

          let image = it?.image;
          // Si la imagen es un objeto persisted, intentar extraer cadena
          if (image && typeof image === 'object') {
            const vals = Object.values(image).filter(x => typeof x === 'string' && x.trim());
            if (vals.length > 0) image = vals[0].trim();
            else image = null;
          }
          if (typeof image === 'string') {
            // Reemplazar png por webp cuando corresponda
            if (image.startsWith('/images/') && /\.png$/i.test(image)) {
              image = image.replace(/\.png$/i, '.webp');
            }
            // Normalizar rutas relativas a URL estática
            image = getStaticUrl(image);
          }

          return { ...it, price, image };
        });

        const normalizedItems = migratedItems.map(item => {
          if (!item.promotionId) return item;
          const packageQuantity = Math.max(2, Number(item.promotionPackageQuantity) || 2);
          const selections = Array.isArray(item.colorSelections) ? item.colorSelections : [];
          const selectionQuantities = selections.map(selection => Math.max(1, Number(selection.quantity) || 1));
          const selectionTotal = selectionQuantities.reduce((total, quantity) => total + quantity, 0);

          if (selectionTotal === 0 || selections.length === 0) {
            return { ...item, promotionPackageQuantity: packageQuantity, quantity: packageQuantity };
          }

          const allocations = selectionQuantities.map(quantity =>
            (quantity * packageQuantity) / selectionTotal
          );
          const normalizedQuantities = allocations.map(Math.floor);
          let remaining = packageQuantity - normalizedQuantities.reduce((total, quantity) => total + quantity, 0);
          const remainderOrder = allocations
            .map((quantity, index) => ({ index, fraction: quantity - normalizedQuantities[index] }))
            .sort((left, right) => right.fraction - left.fraction);
          for (let index = 0; index < remaining; index += 1) {
            normalizedQuantities[remainderOrder[index].index] += 1;
          }

          const colorSelections = selections
            .map((selection, index) => ({ ...selection, quantity: normalizedQuantities[index] }))
            .filter(selection => selection.quantity > 0);
          return {
            ...item,
            promotionPackageQuantity: packageQuantity,
            quantity: packageQuantity,
            colorSelections
          };
        });

        return { ...state, items: normalizedItems };
      }
    }
  )
);
