import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { productService, productInterestService, reviewService, getStaticUrl } from '../services/api';
import { useCartStore } from '../store/cartStore';
import { useAuthStore } from '../store/authStore';
import SEO from '../components/SEO';
import StructuredData from '../components/StructuredData';
import OptimizedImage from '../components/OptimizedImage';
import '../styles/productDetail.css';
import { renderDescription } from '../utils/renderDescription.jsx';
import { getVariantImageSources } from '../utils/productImagePresentation';
import { useSwipeNavigation } from '../utils/useSwipeNavigation';
import { getProductCategoryLabel, getProductSizes, isFashionProduct } from '../utils/productCatalog';
import { publishWhatsAppContext } from '../utils/whatsappContext';

const getProductImageUrls = (product, variant = null) => {
  const imageUrls = getVariantImageSources(product, variant)
    .map(value => getStaticUrl(typeof value === 'string' ? value.trim() : value))
    .filter(Boolean);

  return [...new Set(imageUrls)];
};

function ProductDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [currentImage, setCurrentImage] = useState(null);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [images, setImages] = useState([]);
  const [cartNotice, setCartNotice] = useState(null);
  const [imageAspectRatio, setImageAspectRatio] = useState(null);
  const [imageAspectRatios, setImageAspectRatios] = useState({});
  const { addItem } = useCartStore();
  const { user, isAuthenticated } = useAuthStore();

  useEffect(() => {
    if (!product) return undefined;
    publishWhatsAppContext({
      productTitle: product.title || product.name,
      color: selectedColor?.name || null,
      size: selectedSize || null,
      url: window.location.href
    });
    return () => publishWhatsAppContext(null);
  }, [product, selectedColor, selectedSize]);

  useEffect(() => {
    if (!cartNotice) return undefined;
    const timeout = window.setTimeout(() => setCartNotice(null), 3500);
    return () => window.clearTimeout(timeout);
  }, [cartNotice]);

  const [interestName, setInterestName] = useState('');
  const [interestWhatsapp, setInterestWhatsapp] = useState('');
  const [interestSubmitting, setInterestSubmitting] = useState(false);
  const [interestSuccess, setInterestSuccess] = useState('');
  const [interestError, setInterestError] = useState('');

  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState('');
  const [reviews, setReviews] = useState([]);
  const [reviewsSummary, setReviewsSummary] = useState({ count: 0, average: 0 });

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState('');
  const [reviewFormError, setReviewFormError] = useState('');

  // Verificar si el producto tiene variantes de color
  const colorVariants = product?.attributes?.colorVariants || [];
  const hasColorVariants = colorVariants.length > 0;
  const isFashion = isFashionProduct(product);
  const availableSizes = isFashion ? getProductSizes(product, selectedColor) : [];

  useEffect(() => {
    if (!product?.id || typeof product.id !== 'number') return;
    const fetchReviews = async () => {
      try {
        setReviewsLoading(true);
        setReviewsError('');
        const res = await reviewService.listByProduct(product.id);
        const data = res.data || {};
        setReviews(Array.isArray(data.reviews) ? data.reviews : []);
        setReviewsSummary(data.summary || { count: 0, average: 0 });
      } catch (err) {
        console.error('Error cargando reseñas:', err);
        setReviewsError(err?.response?.data?.message || 'No se pudieron cargar las reseñas');
        setReviews([]);
        setReviewsSummary({ count: 0, average: 0 });
      } finally {
        setReviewsLoading(false);
      }
    };
    fetchReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        setImageAspectRatio(null);
        setImageAspectRatios({});
        const response = await productService.getById(slug);
        if (!response.data || !response.data.id) {
          setError('El producto no existe o no está disponible');
          setProduct(null);
          setLoading(false);
          return;
        }
        const fetchedProduct = response.data;
        setProduct(fetchedProduct);

        // Leer el color desde query params
        const colorFromUrl = searchParams.get('color');
        const sizeFromUrl = searchParams.get('size');
        const imageIndexFromUrl = Number(searchParams.get('image'));

        // Establecer imagen y color por defecto
        let variants = (fetchedProduct.attributes?.colorVariants || []).map(v => ({
          ...v,
          stock: Number(v.stock) || 0
        }));

        if (variants.length > 0) {
          const targetColor = colorFromUrl
            ? variants.find(v => v.name === colorFromUrl) || variants[0]
            : variants[0];
          setSelectedColor(targetColor);
          const variantSizes = getProductSizes(fetchedProduct, targetColor);
          setSelectedSize(variantSizes.includes(sizeFromUrl) ? sizeFromUrl : variantSizes[0] || null);
          const colorImages = getProductImageUrls(fetchedProduct, targetColor);
          const initialImageIndex = Number.isInteger(imageIndexFromUrl) &&
            imageIndexFromUrl >= 0 &&
            imageIndexFromUrl < colorImages.length
            ? imageIndexFromUrl
            : 0;
          setImages(colorImages);
          setCurrentImage(colorImages[initialImageIndex]);
          setCurrentImageIndex(initialImageIndex);
        } else {
          const productSizes = getProductSizes(fetchedProduct);
          setSelectedSize(productSizes.includes(sizeFromUrl) ? sizeFromUrl : productSizes[0] || null);
          const placeholder = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="500" height="500"%3E%3Crect fill="%23eee" width="500" height="500"/%3E%3Ctext x="50%25" y="50%25" font-size="18" fill="%23999" text-anchor="middle" dy=".3em" font-family="Arial"%3ESin imagen%3C/text%3E%3C/svg%3E';
          const productImages = getProductImageUrls(fetchedProduct);
          if (productImages.length === 0) productImages.push(placeholder);
          const initialImageIndex = Number.isInteger(imageIndexFromUrl) &&
            imageIndexFromUrl >= 0 &&
            imageIndexFromUrl < productImages.length
            ? imageIndexFromUrl
            : 0;
          setImages(productImages);
          setCurrentImage(productImages[initialImageIndex]);
          setCurrentImageIndex(initialImageIndex);
        }
      } catch (err) {
        const errorMsg = err.response?.status === 404
          ? 'El producto no existe'
          : err.message || 'Error al cargar el producto';
        setError(errorMsg);
        setProduct(null);
        console.error('Error cargando producto:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [slug, searchParams]);

  // ...existing code...

  const myReview = isAuthenticated && user?.id
    ? reviews.find(r => Number(r.userId) === Number(user.id))
    : null;

  useEffect(() => {
    if (!isAuthenticated) {
      setReviewRating(5);
      setReviewComment('');
      return;
    }
    if (myReview) {
      setReviewRating(Number(myReview.rating) || 5);
      setReviewComment(myReview.comment || '');
    } else {
      setReviewRating(5);
      setReviewComment('');
    }
    // Solo cuando cambia la reseña propia
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myReview?.id, isAuthenticated]);

  const handleColorChange = colorVariant => {
    setSelectedColor(colorVariant);
    setSelectedSize(getProductSizes(product, colorVariant)[0] || null);
    const colorImages = getProductImageUrls(product, colorVariant);
    setImages(colorImages);
    setCurrentImage(colorImages[0]);
    setCurrentImageIndex(0);
    const size = getProductSizes(product, colorVariant)[0] || null;
    publishWhatsAppContext({
      productTitle: product.title || product.name,
      color: colorVariant.name,
      size,
      url: window.location.href
    });
  };

  const nextImage = () => {
    const newIndex = (currentImageIndex + 1) % images.length;
    setCurrentImageIndex(newIndex);
    setCurrentImage(images[newIndex]);
  };

  const prevImage = () => {
    const newIndex = (currentImageIndex - 1 + images.length) % images.length;
    setCurrentImageIndex(newIndex);
    setCurrentImage(images[newIndex]);
  };

  const swipeHandlers = useSwipeNavigation({
    enabled: images.length > 1,
    onPrevious: prevImage,
    onNext: nextImage
  });

  const handleAddToCart = () => {
    if (availableSizes.length > 0 && !selectedSize) return;
    const options = { quantity };
    if (selectedColor) {
      options.color = selectedColor.name;
      options.colorHex = selectedColor.hex;
    }
    if (selectedSize) options.size = selectedSize;
    addItem(product, options);
    const optionsLabel = [
      selectedColor?.name ? `Color: ${selectedColor.name}` : '',
      selectedSize ? `Talla: ${selectedSize}` : ''
    ].filter(Boolean);
    setCartNotice({
      id: Date.now(),
      message: `${product.title || product.name} se agregó al carrito${optionsLabel.length ? ` · ${optionsLabel.join(' · ')}` : ''}.`
    });
    setQuantity(1);
  };

  const handleSubmitInterest = async (e) => {
    e.preventDefault();
    if (!product?.id) return;
    try {
      setInterestSubmitting(true);
      setInterestError('');
      setInterestSuccess('');
      const res = await productInterestService.create({
        productId: product.id,
        name: interestName,
        whatsapp: interestWhatsapp
      });
      setInterestSuccess(res.data?.message || 'Listo. Te contactaremos por WhatsApp cuando haya disponibilidad.');
      setInterestName('');
      setInterestWhatsapp('');
    } catch (err) {
      console.error('Error enviando interés:', err);
      setInterestError(err?.response?.data?.message || 'No se pudo enviar la solicitud');
    } finally {
      setInterestSubmitting(false);
    }
  };

  const renderStars = (value) => {
    const v = Math.max(0, Math.min(5, Number(value) || 0));
    return (
      <span className="review-stars" aria-label={`${v} de 5`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className={i < v ? 'star star--on' : 'star'}>
            ★
          </span>
        ))}
      </span>
    );
  };

  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setReviewFormError('Inicia sesión para dejar una reseña.');
      return;
    }
    try {
      setReviewSubmitting(true);
      setReviewSuccess('');
      setReviewFormError('');

      const payload = {
        rating: Number(reviewRating),
        comment: String(reviewComment || '').trim()
      };

      if (!payload.rating || payload.rating < 1 || payload.rating > 5) {
        setReviewFormError('Selecciona una calificación entre 1 y 5.');
        return;
      }
      if (payload.comment.length < 3) {
        setReviewFormError('Escribe un comentario (mínimo 3 caracteres).');
        return;
      }

      if (myReview) {
        await reviewService.update(myReview.id, payload);
        setReviewSuccess('Reseña actualizada.');
      } else {
        await reviewService.createForProduct(product?.id || slug, payload);
        setReviewSuccess('Reseña publicada.');
      }

      await fetchReviews();
    } catch (err) {
      console.error('Error guardando reseña:', err);
      setReviewFormError(err?.response?.data?.message || 'No se pudo guardar la reseña');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const handleDeleteMyReview = async () => {
    if (!myReview) return;
    const ok = window.confirm('¿Eliminar tu reseña?');
    if (!ok) return;
    try {
      setReviewSubmitting(true);
      setReviewSuccess('');
      setReviewFormError('');
      await reviewService.delete(myReview.id);
      setReviewSuccess('Reseña eliminada.');
      setReviewRating(5);
      setReviewComment('');
      await fetchReviews();
    } catch (err) {
      console.error('Error eliminando reseña:', err);
      setReviewFormError(err?.response?.data?.message || 'No se pudo eliminar la reseña');
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) return <div className="loading">Cargando producto...</div>;
  if (error || !product) {
    return (
      <div className="container">
        <SEO title="Producto no encontrado" description="No encontramos este producto en Karell Premium." robots="noindex, nofollow" />
        <div className="error" role="status">{error || 'Producto no encontrado'}</div>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/products')}>
          Volver al catálogo
        </button>
      </div>
    );
  }

  const availableStock = hasColorVariants
    ? Number(selectedColor?.stock ?? 0)
    : Number(product.stock ?? 0);
  const currentImageAspectRatio = imageAspectRatios[currentImage] ?? imageAspectRatio;
  const isOutOfStock = Number(availableStock) <= 0;

  // Construir array de URLs absolutas de imágenes públicas
  const normalizeImageUrl = (img) => {
    if (!img) return null;
    return getStaticUrl(img);
  };

  let productImages = [];
  if (hasColorVariants && selectedColor && Array.isArray(selectedColor.images) && selectedColor.images.length > 0) {
    productImages = selectedColor.images.map(normalizeImageUrl).filter(Boolean);
  } else if (Array.isArray(product.attributes?.images) && product.attributes.images.length > 0) {
    productImages = product.attributes.images.map(normalizeImageUrl).filter(Boolean);
  } else if (Array.isArray(product.attributes?.gallery) && product.attributes.gallery.length > 0) {
    productImages = product.attributes.gallery.map(normalizeImageUrl).filter(Boolean);
  } else if (product.image || product.attributes?.image) {
    const img = normalizeImageUrl(product.image || product.attributes?.image);
    productImages = img ? [img] : [];
  } else if (currentImage) {
    const img = normalizeImageUrl(currentImage);
    productImages = img ? [img] : [];
  }

  // Si no hay imágenes específicas, usar las cargadas en estado (ya normalizadas)
  const schemaImages = productImages.length > 0 ? productImages : images.filter(Boolean);

  // Calcular fecha de validez del precio (1 mes por defecto)
  const priceValidUntil = (() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  })();

  const baseDescription = String(product.description || '');
  const baseDescriptionText = baseDescription
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLocaleLowerCase('es');
  const hasUnmatchedVariantDescription = Boolean(
    selectedColor?.name &&
    colorVariants.some(variant =>
      variant.name &&
      variant.name !== selectedColor.name &&
      baseDescriptionText.includes(String(variant.name).toLocaleLowerCase('es'))
    ) &&
    !baseDescriptionText.includes(selectedColor.name.toLocaleLowerCase('es'))
  );
  const activeDescription = selectedColor?.description?.trim() ||
    (hasUnmatchedVariantDescription ? '' : baseDescription);
  const plainDescription = String(activeDescription)
    .replace(/<[^>]*>/g, ' ')
    .replace(/[#*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const productPriceText = Number(product.price).toLocaleString('es-CO', { maximumFractionDigits: 0 });
  const metaDescription = `${plainDescription || product.title || product.name} Precio: $${productPriceText} COP. Envío según destino.`.slice(0, 155).trim();

  // Reseñas y ratings
  const aggregateRating = (reviewsSummary && reviewsSummary.count > 0) ? {
    '@type': 'AggregateRating',
    'ratingValue': reviewsSummary.average,
    'reviewCount': reviewsSummary.count
  } : undefined;

  const reviewList = (reviews && reviews.length > 0)
    ? reviews.slice(0, 5).map(r => ({
        '@type': 'Review',
        'author': {
          '@type': 'Person',
          'name': r.userName || 'Usuario'
        },
        'datePublished': r.createdAt ? r.createdAt.split('T')[0] : undefined,
        'reviewBody': r.comment,
        'reviewRating': {
          '@type': 'Rating',
          'ratingValue': r.rating,
          'bestRating': 5,
          'worstRating': 1
        }
      }))
    : undefined;

  const priceNumber = Number(product.price);
  const hasValidPrice = Number.isFinite(priceNumber);

  const productData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title || product.name,
    ...(plainDescription ? { description: plainDescription } : {}),
    ...(schemaImages.length > 0 ? { image: schemaImages } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(selectedColor?.name ? { color: selectedColor.name } : {}),
    brand: {
      '@type': 'Brand',
      name: 'Karell Premium'
    },
    ...(hasValidPrice
      ? {
          offers: {
            '@type': 'Offer',
            url: window.location.href,
            priceCurrency: 'COP',
            price: priceNumber.toFixed(2),
            availability: availableStock > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            priceValidUntil
          }
        }
      : {}),
    ...(aggregateRating && { aggregateRating }),
    ...(reviewList && { review: reviewList })
  };

  // Imagen principal para OG/Twitter (prioriza la primera imagen válida)
  const mainOgImage = schemaImages[0] || 'https://www.karellpremium.com.co/images/logo.webp';

  // FAQ para rich results del PDP
  const faqData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': [
      {
        '@type': 'Question',
        'name': '¿Hacen envíos en Colombia?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': 'Hacemos envíos a las zonas habilitadas. El costo y el tiempo estimado se calculan según el destino y se muestran antes de confirmar la compra.'
        }
      },
      {
        '@type': 'Question',
        'name': '¿Qué pasa si el producto está agotado?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': 'Si no hay stock disponible, puedes dejar tus datos y te notificamos cuando vuelva a estar disponible.'
        }
      },
      {
        '@type': 'Question',
        'name': '¿Puedo pagar cuando reciba el pedido?',
        'acceptedAnswer': {
          '@type': 'Answer',
          'text': 'Aceptamos pago contraentrega en las zonas habilitadas y métodos de pago en línea cuando estén disponibles.'
        }
      }
    ]
  };

  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Inicio',
        item: window.location.origin
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Productos',
        item: `${window.location.origin}/products`
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: product.title || product.name,
        item: window.location.href
      }
    ]
  };

  return (
    <div className="product-detail">
      <SEO
        title={product.title || product.name}
        description={metaDescription}
        image={mainOgImage}
      />
      <StructuredData type="product" data={productData} />
      <StructuredData type="faq-product" data={faqData} />
      <StructuredData type="breadcrumb-product" data={breadcrumbData} />
      <div className="container">
        <button onClick={() => navigate('/products')} className="btn-back">
          ← Volver a productos
        </button>
        <div className="product-detail-content">
          <div
            className={`product-image-large${currentImageAspectRatio ? ' product-image-large--adaptive' : ''}`}
            {...swipeHandlers}
            style={currentImageAspectRatio ? {
              '--product-image-ratio': currentImageAspectRatio,
              '--product-image-width': `${Math.min(currentImageAspectRatio * 400, 640)}px`
            } : undefined}
          >
            <OptimizedImage
              src={currentImage || product.image || product.attributes?.image || 'https://via.placeholder.com/500'}
              alt={product.title || product.name}
              width="500"
              height="500"
              objectFit="contain"
              loading="eager"
              onDimensions={({ ratio }) => {
                setImageAspectRatio(ratio);
                setImageAspectRatios(previous => (
                  previous[currentImage] === ratio
                    ? previous
                    : { ...previous, [currentImage]: ratio }
                ));
              }}
            />
            {images.length > 1 && (
              <>
                <button 
                  className="carousel-btn carousel-prev" 
                  onClick={prevImage}
                  aria-label="Imagen anterior"
                >
                  ‹
                </button>
                <button 
                  className="carousel-btn carousel-next" 
                  onClick={nextImage}
                  aria-label="Imagen siguiente"
                >
                  ›
                </button>
                <div className="carousel-dots">
                  {images.map((_, idx) => (
                    <span
                      key={idx}
                      className={`dot ${idx === currentImageIndex ? 'active' : ''}`}
                      onClick={() => {
                        setCurrentImageIndex(idx);
                        setCurrentImage(images[idx]);
                      }}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="product-info-detail">
            <h1>{product.title || product.name}</h1>
            <p className="product-category">{getProductCategoryLabel(product)}</p>

            {hasColorVariants && (
              <div className="color-selector-detail">
                <h3>Selecciona un color:</h3>
                <div className="color-options-detail">
                  {colorVariants.map((variant, idx) => (
                    <button
                      key={idx}
                      className={`color-option-detail ${selectedColor?.name === variant.name ? 'active' : ''} ${(Number(variant.stock) || 0) <= 0 ? 'out-of-stock' : ''}`}
                      onClick={() => handleColorChange(variant)}
                      title={`Stock disponible: ${variant.stock || 0}`}
                    >
                      <div className="color-circle" style={{ backgroundColor: variant.hex }}>
                        {selectedColor?.name === variant.name && <span className="check-mark">✓</span>}
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <span className="color-name">{variant.name}</span>
                        <span className={`color-stock ${(Number(variant.stock) || 0) <= 0 ? 'out-of-stock' : ''}`}>
                          Stock: {variant.stock || 0}
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {isFashion && availableSizes.length > 0 && (
              <div className="product-sizes-detail" aria-label="Selecciona una talla">
                <h3>Tallas disponibles</h3>
                <div className="product-sizes-detail-options">
                  {availableSizes.map(size => (
                    <button
                      type="button"
                      key={size}
                      className={`product-size-detail-option${selectedSize === size ? ' is-selected' : ''}`}
                      aria-pressed={selectedSize === size}
                      onClick={() => {
                        setSelectedSize(size);
                        publishWhatsAppContext({
                          productTitle: product.title || product.name,
                          color: selectedColor?.name || null,
                          size,
                          url: window.location.href
                        });
                      }}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="product-price-detail">
              {!isOutOfStock ? (
                <>
                  <span className="price">${Number(product.price).toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span>
                  {Number(product.compareAtPrice) > Number(product.price) && (
                    <span className="original-price">${Number(product.compareAtPrice).toLocaleString('es-CO', { maximumFractionDigits: 0 })}</span>
                  )}
                </>
              ) : (
                <div className="product-unavailable-box" role="status">
                  <div className="product-unavailable-title">Producto no disponible</div>
                  <div className="product-unavailable-desc">
                    Déjanos tu nombre y tu WhatsApp y te contactamos cuando vuelva a estar disponible.
                  </div>
                </div>
              )}
            </div>

            <div className={`product-stock ${Number(availableStock) <= 0 ? 'out-of-stock' : ''}`}>
              Stock: <strong>{availableStock}</strong>
            </div>

            {!isOutOfStock ? (
              <div className="add-to-cart-section">
                <div className="quantity-selector">
                  <button onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1}>
                    -
                  </button>
                  <input
                    type="number"
                    value={quantity}
                    onChange={e => setQuantity(Math.max(1, parseInt(e.target.value) || 1))}
                    min="1"
                    max={selectedColor ? (selectedColor.stock || product.stock) : product.stock}
                  />
                  <button
                    onClick={() => setQuantity(Math.min(selectedColor ? (selectedColor.stock || product.stock) : product.stock, quantity + 1))}
                    disabled={quantity >= (selectedColor ? (selectedColor.stock || product.stock) : product.stock)}
                  >
                    +
                  </button>
                </div>
                <button
                  onClick={handleAddToCart}
                  className="btn btn-primary btn-lg"
                  disabled={availableSizes.length > 0 && !selectedSize}
                >
                  {availableSizes.length > 0 && !selectedSize ? 'Selecciona una talla' : 'Agregar al carrito'}
                </button>
              </div>
            ) : (
              <div className="product-interest-form-wrap">
                <form className="product-interest-form" onSubmit={handleSubmitInterest}>
                  <div className="product-interest-row">
                    <label>
                      Nombre
                      <input
                        type="text"
                        value={interestName}
                        onChange={(e) => setInterestName(e.target.value)}
                        required
                        maxLength={120}
                        placeholder="Tu nombre"
                      />
                    </label>
                    <label>
                      WhatsApp
                      <input
                        type="tel"
                        value={interestWhatsapp}
                        onChange={(e) => setInterestWhatsapp(e.target.value)}
                        required
                        maxLength={30}
                        placeholder="Ej: +57 300 123 4567"
                      />
                    </label>
                  </div>
                  <button className="btn btn-primary" type="submit" disabled={interestSubmitting}>
                    {interestSubmitting ? 'Enviando...' : 'Quiero que me contacten'}
                  </button>
                  {interestSuccess && <div className="product-interest-success">{interestSuccess}</div>}
                  {interestError && <div className="product-interest-error">{interestError}</div>}
                </form>
              </div>
            )}

            {cartNotice && (
              <div key={cartNotice.id} className="product-cart-notice" role="status" aria-live="polite">
                {cartNotice.message}
              </div>
            )}

            {activeDescription && (
              <div className="product-description-detail">
                {renderDescription(activeDescription)}
              </div>
            )}
            {!activeDescription && hasUnmatchedVariantDescription && (
              <p className="product-variant-description-note">
                La descripción específica de este color aún no está disponible.{' '}
                <a
                  href={`https://wa.me/573158164656?text=${encodeURIComponent(`Hola, quisiera consultar detalles de ${product.title || product.name} en color ${selectedColor.name}.`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Consúltanos por WhatsApp.
                </a>
              </p>
            )}

            {product.features && (
              <div className="product-features">
                <h3>Características</h3>
                <ul>
                  {product.features.map((feature, index) => (
                    <li key={index}>{feature}</li>
                  ))}
                </ul>
              </div>
            )}

            <div className="product-reviews">
              <div className="product-reviews__header">
                <h3>Reseñas</h3>
                <div className="product-reviews__summary">
                  {renderStars(Math.round(reviewsSummary.average || 0))}
                  <span className="product-reviews__summary-text">
                    {Number(reviewsSummary.average || 0).toFixed(1)}/5 ({reviewsSummary.count || 0})
                  </span>
                </div>
              </div>

              {reviewsLoading && <div className="product-reviews__hint">Cargando reseñas...</div>}
              {reviewsError && <div className="product-reviews__error">{reviewsError}</div>}

              {!reviewsLoading && !reviewsError && (
                <div className="review-list">
                  {reviews.length === 0 ? (
                    <div className="review-empty">Aún no hay reseñas. Sé el primero en comentar.</div>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className={`review-item ${myReview?.id === r.id ? 'review-item--mine' : ''}`}>
                        <div className="review-item__top">
                          <div className="review-item__author">
                            {r.user?.avatar ? (
                              <img
                                className="review-item__avatar"
                                src={getStaticUrl(r.user.avatar)}
                                alt={(r.user?.name || 'Usuario') + ' avatar'}
                                loading="lazy"
                              />
                            ) : (
                              <div className="review-item__avatar review-item__avatar--placeholder" aria-hidden="true" />
                            )}
                            <span className="review-item__name">
                              {(r.user?.name || 'Usuario') + (r.user?.lastName ? ' ' + r.user.lastName : '')}
                            </span>
                            <span className="review-item__date">
                              {r.createdAt ? new Date(r.createdAt).toLocaleDateString('es-CO') : ''}
                            </span>
                            {r.verifiedPurchase && <span className="review-item__verified">Compra verificada</span>}
                            {myReview?.id === r.id && <span className="review-item__badge">Tu reseña</span>}
                          </div>
                          <div className="review-item__rating">{renderStars(r.rating)}</div>
                        </div>
                        <div className="review-item__comment">{r.comment}</div>
                      </div>
                    ))
                  )}
                </div>
              )}

              <div className="review-form-wrap">
                <h4 className="review-form-title">{myReview ? 'Editar tu reseña' : 'Escribe una reseña'}</h4>

                {!isAuthenticated ? (
                  <div className="review-login-hint">Inicia sesión para dejar una reseña.</div>
                ) : (
                  <form className="review-form" onSubmit={handleSubmitReview}>
                    <label className="review-field">
                      Calificación
                      <select
                        value={reviewRating}
                        onChange={(e) => setReviewRating(Number(e.target.value))}
                        disabled={reviewSubmitting}
                      >
                        <option value={5}>5 - Excelente</option>
                        <option value={4}>4 - Muy bueno</option>
                        <option value={3}>3 - Bueno</option>
                        <option value={2}>2 - Regular</option>
                        <option value={1}>1 - Malo</option>
                      </select>
                    </label>

                    <label className="review-field">
                      Comentario
                      <textarea
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="Cuéntanos tu experiencia con este producto"
                        maxLength={2000}
                        rows={4}
                        disabled={reviewSubmitting}
                      />
                    </label>

                    <div className="review-actions">
                      <button className="btn btn-primary" type="submit" disabled={reviewSubmitting}>
                        {reviewSubmitting ? 'Guardando...' : (myReview ? 'Guardar cambios' : 'Publicar reseña')}
                      </button>
                      {myReview && (
                        <button
                          className="btn btn-secondary"
                          type="button"
                          onClick={handleDeleteMyReview}
                          disabled={reviewSubmitting}
                        >
                          Eliminar
                        </button>
                      )}
                    </div>

                    {reviewSuccess && <div className="review-success">{reviewSuccess}</div>}
                    {reviewFormError && <div className="review-error">{reviewFormError}</div>}
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}

export default ProductDetail;
