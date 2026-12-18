import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCartStore } from '../store/cartStore';
import OptimizedImage from '../components/OptimizedImage';
import {
  formatCartVariantSelection,
  getCartItemImages,
  getCartItemVariantSelections
} from '../utils/cartItemPresentation';
import '../styles/cart.css';
import SEO from '../components/SEO';

function CartVariantDetails({ item }) {
  const variants = getCartItemVariantSelections(item);
  if (variants.length === 0) return null;

  return (
    <div className="cart-item-variants">
      {variants.map((variant, index) => (
        <span className="cart-item-variant" key={`${variant.name}-${variant.size || ''}-${index}`}>
          {variant.hex && (
            <span className="cart-item-variant-dot" style={{ backgroundColor: variant.hex }} aria-hidden="true" />
          )}
          {formatCartVariantSelection(variant)}
        </span>
      ))}
    </div>
  );
}

function Cart() {
  const navigate = useNavigate();
  const { items, removeItem, updateQuantity, clearCart } = useCartStore();

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  if (items.length === 0) {
    return (
      <div className="cart-empty">
        <SEO
          title="Tu carrito está vacío"
          description="Tu carrito de compras en Karell Premium está vacío. Explora nuestro catálogo de tecnología, accesorios y moda."
          robots="noindex, nofollow"
        />
        <div className="container">
          <h2>Tu carrito está vacío</h2>
          <p>Explora nuestros productos y añade algunos a tu carrito</p>
          <Link to="/products" className="btn btn-primary">
            Ir a productos
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="cart-page">
      <SEO
        title="Tu carrito de compras"
        description="Revisa y edita los productos de tu carrito antes de finalizar la compra en Karell Premium."
        robots="noindex, nofollow"
      />
      <div className="container">
        <div className="page-header">
          <button onClick={() => navigate(-1)} className="btn-back">
            ← Volver
          </button>
          <h1>Tu carrito</h1>
        </div>

        <div className="cart-content">
          <div className="cart-items">
            {items.map(item => {
              const promotionImages = getCartItemImages(item);
              const itemTotal = item.price * item.quantity;
              return (
                <div key={item.key} className="cart-item">
                  {item.promotionId && promotionImages.length > 1 ? (
                    <div
                      className="cart-item-promotion-gallery"
                      data-count={promotionImages.length}
                      aria-label={`Imágenes de las ${item.promotionPackageQuantity} unidades del paquete`}
                    >
                      {promotionImages.map((src, index) => (
                        <OptimizedImage
                          key={`${src}-${index}`}
                          src={src}
                          alt={`${item.title}, unidad ${index + 1} del paquete`}
                          className="cart-item-image"
                          width="100"
                          height="100"
                          objectFit="contain"
                        />
                      ))}
                    </div>
                  ) : (
                    <OptimizedImage
                      src={item.image || 'https://via.placeholder.com/100'}
                      alt={item.title}
                      className="cart-item-image"
                      width="100"
                      height="100"
                      objectFit="cover"
                    />
                  )}
                  <div className="item-info">
                    <h3>{item.title}</h3>
                    {item.promotionId && (
                      <p className="cart-promotion-label">
                        {item.promotionTitle}
                      </p>
                    )}
                    <CartVariantDetails item={item} />
                    {!item.promotionId && (
                      <p className="item-price">
                        Precio unitario: ${Number(item.price).toLocaleString('es-CO', { maximumFractionDigits: 0 })}
                      </p>
                    )}
                  </div>
                  <div className="cart-item-actions">
                    {item.promotionId ? (
                      <span className="cart-fixed-quantity">
                        Paquete fijo · {item.promotionPackageQuantity} unidades
                      </span>
                    ) : (
                      <div className="item-quantity">
                        <button
                          onClick={() => updateQuantity(item.key, Math.max(1, item.quantity - 1))}
                          disabled={item.quantity <= 1}
                          aria-label={`Disminuir cantidad de ${item.title}`}
                        >
                          -
                        </button>
                        <input
                          type="number"
                          value={item.quantity}
                          onChange={e => updateQuantity(item.key, parseInt(e.target.value) || 1)}
                          min="1"
                          aria-label={`Cantidad de ${item.title}`}
                        />
                        <button
                          onClick={() => updateQuantity(item.key, item.quantity + 1)}
                          aria-label={`Aumentar cantidad de ${item.title}`}
                        >
                          +
                        </button>
                      </div>
                    )}
                    <button onClick={() => removeItem(item.key)} className="btn btn-danger btn-sm">
                      Eliminar
                    </button>
                  </div>
                  <div className="item-total">
                    {item.promotionId && <small>Precio del paquete</small>}
                    <strong>${itemTotal.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</strong>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="cart-summary">
            <h2>Resumen del pedido</h2>
            <div className="summary-items">
              {items.map(item => (
                <div key={item.key} className="summary-item">
                  <div className="summary-item-info">
                    <span className="summary-item-name">
                      {item.title}
                      {item.promotionId && <small className="cart-promotion-summary"> · {item.promotionTitle}</small>}
                    </span>
                    <CartVariantDetails item={item} />
                    <span className="summary-item-qty">
                      {item.promotionId
                        ? `${item.promotionPackageQuantity} unidades · cantidad fija`
                        : `Cantidad: ${item.quantity}`}
                    </span>
                  </div>
                  <span className="summary-item-price">
                    {item.promotionId && <small>Paquete</small>}
                    ${(item.price * item.quantity).toLocaleString('es-CO', { maximumFractionDigits: 0 })}
                  </span>
                </div>
              ))}
            </div>
            <div className="summary-divider"></div>
            <div className="summary-row">
              <span>Subtotal:</span>
              <span>${total.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span>
            </div>
            <div className="summary-row total">
              <span>Total antes del envío:</span>
              <span>${total.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span>
            </div>
            <p className="cart-shipping-note">
              El envío se calcula en el checkout según el destino. Verás el total final antes de confirmar la compra.
            </p>

            <Link to="/checkout" className="btn btn-primary btn-block">
              Proceder al pago
            </Link>
            <button onClick={clearCart} className="btn btn-outline btn-block mt-2">
              Vaciar carrito
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Cart;
