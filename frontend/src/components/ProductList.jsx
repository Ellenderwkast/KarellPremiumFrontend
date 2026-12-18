import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { productService, promotionService } from '../services/api';
import ProductCard from './ProductCard';
import PromotionCard from './PromotionCard';
import { getProductCategoryLabel, inferProductCategory, PRODUCT_CATEGORIES } from '../utils/productCatalog';
import '../styles/productList.css';
import '../styles/promotions.css';

function ProductSkeleton() {
  return (
    <div className="product-card skeleton">
      <div className="skeleton-image" />
      <div className="skeleton-title" />
      <div className="skeleton-price" />
      <div className="skeleton-btn" />
    </div>
  );
}

const isDev = import.meta.env.DEV;

function ProductList({ homeMode = false }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [promotions, setPromotions] = useState([]);
  const [promotionsLoading, setPromotionsLoading] = useState(true);
  const [promotionsError, setPromotionsError] = useState('');
  const [showPromotions, setShowPromotions] = useState(false);
  const hasFetchedProducts = useRef(false);
  const [searchParams] = useSearchParams();
  const searchTerm = searchParams.get('search') || '';
  const requestedCategory = searchParams.get('category');
  const categoryFromUrl = PRODUCT_CATEGORIES.some(category => category.value === requestedCategory)
    ? requestedCategory
    : 'all';
  const [selectedCategory, setSelectedCategory] = useState(categoryFromUrl);
  const visibleProducts = selectedCategory === 'all'
    ? products
    : products.filter(product => inferProductCategory(product) === selectedCategory);
  const availableCategories = PRODUCT_CATEGORIES.filter(category =>
    products.some(product => inferProductCategory(product) === category.value)
  );

  const fetchProducts = async (showLoading = false) => {
    try {
      if (showLoading || !hasFetchedProducts.current) setLoading(true);
      if (isDev) console.log('Fetching products from API...');
      const response = await productService.getAll();
      if (isDev) console.log('Products fetched:', response.data);
      
      let allProducts = response.data;
      
      // Validar que allProducts sea un array
      if (!Array.isArray(allProducts)) {
        console.error('Validation failed - allProducts:', allProducts);
        setError('Error: La respuesta del servidor no es válida');
        setLoading(false);
        return;
      }

      // Normalize product attributes: prefer top-level image/colors, otherwise use attributes JSON
      allProducts = allProducts.map(p => {
        const attrs = p.attributes || {};
        return {
          ...p,
          image: p.image || attrs.image || null,
          colors: p.colors || attrs.colors || null,
          title: p.title || p.name || '',
          description: p.description || attrs.description || '',
          id: p.id || p._id || null
        };
      });

      // Filtrar por búsqueda si existe
      if (searchTerm) {
        const term = searchTerm.toLowerCase();
        allProducts = allProducts.filter(
          product =>
            product.title?.toLowerCase().includes(term) ||
            product.description?.toLowerCase().includes(term) ||
            getProductCategoryLabel(product).toLowerCase().includes(term)
        );
      }

      setProducts(allProducts);
      hasFetchedProducts.current = true;
      setError(null);
    } catch (err) {
      if (!hasFetchedProducts.current) setError('Error al cargar los productos');
      console.error('Error fetching products:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isDev) console.log('ProductList mounted, fetching products...');
    fetchProducts(true);
    
    // Recargar cuando la página se vuelve visible (tab/window focus)
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        if (isDev) console.log('Página visible, recargando productos...');
        fetchProducts();
      }
    };

    const handleFocus = () => {
      if (isDev) console.log('Window focused, recargando productos...');
      fetchProducts();
    };

    // Recargar cuando se crea/actualiza/elimina un producto en admin
    const handleProductChanged = () => {
      if (isDev) console.log('Product changed in admin, reloading products...');
      fetchProducts();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('productChanged', handleProductChanged);
    
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('productChanged', handleProductChanged);
    };
  }, [searchTerm]);

  useEffect(() => {
    setSelectedCategory(categoryFromUrl);
  }, [categoryFromUrl]);

  useEffect(() => {
    if (!homeMode) return undefined;
    let active = true;
    promotionService.getActive()
      .then(response => {
        if (!Array.isArray(response.data)) throw new Error('La respuesta de promociones no es válida.');
        if (active) {
          setPromotions(response.data);
          setPromotionsError('');
        }
      })
      .catch(loadError => {
        console.error('Error cargando promociones vigentes:', loadError);
        if (active) setPromotionsError('No se pudieron cargar las promociones. Intenta actualizar la página.');
      })
      .finally(() => {
        if (active) setPromotionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [homeMode]);

  if (!homeMode && loading) {
    // Muestra 4 skeletons mientras carga
    return (
      <div className="product-list-wrapper">
        <div className="product-list">
          {[...Array(4)].map((_, i) => <ProductSkeleton key={i} />)}
        </div>
      </div>
    );
  }
  if (!homeMode && error) return <div className="error">{error}</div>;

  return (
    <div className="product-list-wrapper">
      {searchTerm && (
        <div className="search-results-header">
          <h2>
            Resultados para: <span>"{searchTerm}"</span>
          </h2>
          <p>
            {visibleProducts.length} producto{visibleProducts.length !== 1 ? 's' : ''} encontrado{visibleProducts.length !== 1 ? 's' : ''}
          </p>
        </div>
      )}
      {homeMode ? (
        <nav className="home-promotion-filters" aria-label="Ver productos o promociones">
          <button
            type="button"
            className={`home-promotion-filter${!showPromotions ? ' is-selected' : ''}`}
            aria-pressed={!showPromotions}
            onClick={() => setShowPromotions(false)}
          >
            Todo
          </button>
          <button
            type="button"
            className={`home-promotion-filter home-promotion-filter--promotion${showPromotions ? ' is-selected' : ''}`}
            aria-pressed={showPromotions}
            onClick={() => setShowPromotions(true)}
          >
            <Sparkles size={16} aria-hidden="true" />
            <span className="promotion-filter-label">Promoción</span>
          </button>
        </nav>
      ) : availableCategories.length > 1 && (
        <nav className="product-category-filters" aria-label="Filtrar productos por categoría">
          <button
            type="button"
            className={`product-category-filter${selectedCategory === 'all' ? ' is-selected' : ''}`}
            aria-pressed={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
          >
            Todos
          </button>
          {availableCategories.map(category => (
            <button
              type="button"
              key={category.value}
              className={`product-category-filter${selectedCategory === category.value ? ' is-selected' : ''}`}
              aria-pressed={selectedCategory === category.value}
              onClick={() => setSelectedCategory(category.value)}
            >
              {category.label}
            </button>
          ))}
        </nav>
      )}
      {homeMode && showPromotions ? (
        promotionsLoading ? (
          <div className="promotion-empty" role="status">Cargando promociones...</div>
        ) : promotionsError ? (
          <div className="promotion-empty" role="status">{promotionsError}</div>
        ) : promotions.length > 0 ? (
          <div className="promotion-list">
            {promotions.map(promotion => <PromotionCard key={promotion.id} promotion={promotion} />)}
          </div>
        ) : (
          <div className="promotion-empty">No hay promociones vigentes por ahora. Vuelve pronto para descubrir nuevas ofertas.</div>
        )
      ) : (
        loading ? (
          <div className="product-list">
            {[...Array(4)].map((_, i) => <ProductSkeleton key={i} />)}
          </div>
        ) : error ? (
          <div className="error">{error}</div>
        ) : (
          <div className="product-list">
            {visibleProducts.length > 0 ? (
              visibleProducts.map(product => <ProductCard key={product.id} product={product} />)
            ) : (
              <div className="no-products">
                {searchTerm
                  ? `No hay productos que coincidan con "${searchTerm}" en esta categoría`
                  : 'No hay productos disponibles en esta categoría'}
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

export default ProductList;
