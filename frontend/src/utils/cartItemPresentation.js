export const getCartItemVariantSelections = item => {
  if (Array.isArray(item?.colorSelections) && item.colorSelections.length > 0) {
    return item.colorSelections;
  }

  if (item?.color || item?.size) {
    return [{
      name: item.color || '',
      hex: item.colorHex || '',
      size: item.size || null,
      quantity: 1
    }];
  }

  return [];
};

export const formatCartVariantSelection = selection => {
  const details = [selection.name, selection.size ? `Talla ${selection.size}` : '']
    .filter(Boolean)
    .join(' · ');
  const quantity = Number(selection.quantity) > 1 ? ` ×${selection.quantity}` : '';
  return `${details}${quantity}`;
};

export const getCartItemImages = item => {
  const packageQuantity = Math.max(1, Number(item?.promotionPackageQuantity) || 1);
  if (!item?.promotionId) return item?.image ? [item.image] : [];

  const images = [];
  const selections = Array.isArray(item.colorSelections) ? item.colorSelections : [];
  selections.forEach(selection => {
    const quantity = Math.max(1, Number(selection.quantity) || 1);
    for (let index = 0; index < quantity && images.length < packageQuantity; index += 1) {
      images.push(selection.image || item.image);
    }
  });

  while (images.length < packageQuantity && item.image) {
    images.push(item.image);
  }

  return images.filter(Boolean).slice(0, packageQuantity);
};
