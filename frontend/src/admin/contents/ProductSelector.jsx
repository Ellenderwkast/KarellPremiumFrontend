import React, { useEffect, useState } from 'react';
import api, { getStaticUrl } from '../../services/api';

function ProductSelector({ selectedProducts, setSelectedProducts }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/products')
      .then(res => setProducts(res.data))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  const toggleProduct = (id) => {
    setSelectedProducts(prev =>
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  if (loading) {
    return (
      <section className="content-related-products">
        <h3 className="content-related-products-title">Productos relacionados</h3>
        <p className="content-related-products-message">Cargando productos...</p>
      </section>
    );
  }

  return (
    <section className="content-related-products">
      <h3 className="content-related-products-title">Productos relacionados</h3>
      {products.length === 0 ? (
        <p className="content-related-products-message">No hay productos disponibles para relacionar.</p>
      ) : (
      <div className="content-related-products-list">
        {products.map(prod => {
          const title = prod.title || prod.name || prod.attributes?.name || prod.attributes?.title || prod.attributes?.imageAlt || 'Sin título';
          const img = prod.attributes?.image || prod.image || (prod.images && prod.images[0]) || null;
          const selected = selectedProducts.includes(prod.id) || selectedProducts.includes(String(prod.id));
          return (
            <button
              key={prod.id}
              type="button"
              className={`content-related-product${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              onClick={() => toggleProduct(prod.id)}
            >
              {img ? (
                <img src={getStaticUrl(img)} alt="" className="content-related-product-image" />
              ) : (
                <span className="content-related-product-image is-placeholder" aria-hidden="true" />
              )}
              <span className="content-related-product-copy">
                <span className="content-related-product-name">{title}</span>
                {(prod.sku || prod.code) && (
                  <small className="content-related-product-sku">{prod.sku || prod.code}</small>
                )}
              </span>
            </button>
          );
        })}
      </div>
      )}
    </section>
  );
}

export default ProductSelector;
