import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgePercent, ChevronLeft, ChevronRight, Cpu, Headphones, Headset, Package, ShieldCheck, Shirt, Truck, Watch } from 'lucide-react';
import ProductList from '../components/ProductList';
import SearchBar from '../components/SearchBar';
import SEO from '../components/SEO';
import StructuredData from '../components/StructuredData';
import OptimizedImage from '../components/OptimizedImage';
import VariantCarousel from '../components/VariantCarousel';
import { adminSettingsService, experienceCardService, getStaticUrl } from '../services/api';
import '../styles/home.css';
import '../styles/products.css';

function Home() {
  const [experienceCards, setExperienceCards] = useState([]);
  const [backgroundMedia, setBackgroundMedia] = useState(null);
  const [backgroundLoaded, setBackgroundLoaded] = useState(false);
  const categoriesTrackRef = useRef(null);

  const scrollCategories = direction => {
    categoriesTrackRef.current?.scrollBy({
      left: direction * Math.max(220, categoriesTrackRef.current.clientWidth * 0.72),
      behavior: 'smooth'
    });
  };

  useEffect(() => {
    const track = categoriesTrackRef.current;
    if (!track) return undefined;
    const interval = window.setInterval(() => {
      const card = track.querySelector('.store-category-card');
      const gap = Number.parseFloat(window.getComputedStyle(track).columnGap || '0') || 0;
      const step = card ? card.getBoundingClientRect().width + gap : track.clientWidth * 0.55;
      const atEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      track.scrollTo({
        left: atEnd ? 0 : track.scrollLeft + step,
        behavior: 'smooth'
      });
    }, 3500);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    experienceCardService.getPublic()
      .then(response => {
        if (!Array.isArray(response.data)) {
          throw new Error('La respuesta de tarjetas de experiencia no es válida');
        }
        if (active) setExperienceCards(response.data);
      })
      .catch(error => {
        console.error('Error cargando la sección Vive la experiencia:', error);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    adminSettingsService.getHomepageBackground()
      .then(response => {
        const media = response.data;
        if (
          active &&
          media &&
          typeof media.url === 'string' &&
          ['image', 'video'].includes(media.type)
        ) {
          setBackgroundMedia(media);
        }
      })
      .catch(error => {
        console.error('Error cargando el fondo personalizado de la página principal:', error);
      })
      .finally(() => {
        if (active) setBackgroundLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [ { '@type': 'ListItem', position: 1, name: 'Inicio', item: window.location.origin } ]
  };

  return (
    <div className="home">
      <SEO
        title="Tecnología, accesorios y moda en Colombia"
        description="Explora tecnología, accesorios y moda en Karell Premium. Compra en línea con opciones de pago seguras, envío a toda Colombia y atención cercana."
        appendBrand={false}
      />
      <StructuredData type="breadcrumb" data={breadcrumbData} />
      {backgroundMedia?.type === 'image' ? (
        <img className="image-bg" src={backgroundMedia.url} alt="" aria-hidden="true" />
      ) : backgroundMedia?.type === 'video' || backgroundLoaded ? (
        <video
          className="video-bg"
          src={backgroundMedia?.type === 'video' ? backgroundMedia.url : 'descubre/video22.mp4'}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
      ) : null}

      <section className="hero">
        <div className="container">
          <div className="hero-content">
            <h1 className="sr-only">Tecnología, accesorios y moda para tu día a día</h1>
            <div className="hero-search"><SearchBar /></div>
          </div>
        </div>
      </section>

      <section className="store-categories" aria-labelledby="store-categories-title">
        <div className="container">
          <div className="store-categories-heading">
            <span>Explora la tienda</span>
            <h2 id="store-categories-title">Encuentra lo que va contigo</h2>
            <p>Tecnología, accesorios y moda reunidos en un solo lugar.</p>
            <div className="store-categories-controls" aria-label="Controles de categorías">
              <button type="button" onClick={() => scrollCategories(-1)} aria-label="Ver categorías anteriores">
                <ChevronLeft size={18} />
              </button>
              <button type="button" onClick={() => scrollCategories(1)} aria-label="Ver más categorías">
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <div className="store-categories-grid" ref={categoriesTrackRef}>
            {[
              { key: 'audio', title: 'Audio y audífonos', Icon: Headphones, description: 'Sonido para cada momento' },
              { key: 'smartwatches', title: 'Relojes inteligentes', Icon: Watch, description: 'Tecnología a tu ritmo' },
              { key: 'tech-accessories', title: 'Accesorios tecnológicos', Icon: Cpu, description: 'Complementos prácticos' },
              { key: 'fashion', title: 'Moda y ropa', Icon: Shirt, description: 'Estilo para tu día a día' },
              { key: 'other', title: 'Otros productos', Icon: Package, description: 'Más para descubrir' }
            ].map(({ key, title, Icon, description }) => (
              <Link className="store-category-card" to={`/products?category=${key}`} key={key}>
                <span className="store-category-icon"><Icon size={22} aria-hidden="true" /></span>
                <span className="store-category-copy">
                  <strong>{title}</strong>
                  <small>{description}</small>
                </span>
                <span className="store-category-arrow" aria-hidden="true">→</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="featured-products">
        <div className="products-page">
          <div className="container">
            <ProductList homeMode />
          </div>
        </div>
      </section>

      <VariantCarousel interval={4500} />

      {experienceCards.length > 0 && (
        <section className="info-gallery">
          <div className="container">
            <h2>Vive la experiencia</h2>
            <div className="info-gallery-grid">
              {experienceCards.map(card => {
                const imageUrl = /^\/?descubre\//i.test(card.imageUrl || '')
                  ? `/${card.imageUrl.replace(/^\/+/, '')}`
                  : getStaticUrl(card.imageUrl);
                return (
                  <article className="gallery-item" key={card.id || card.defaultKey}>
                    <div className="gallery-image">
                      {card.imageFit === 'contain' && (
                        <img
                          className="gallery-image-backdrop"
                          src={imageUrl}
                          alt=""
                          aria-hidden="true"
                          loading="lazy"
                          decoding="async"
                        />
                      )}
                      <OptimizedImage
                        src={imageUrl}
                        alt={card.imageAlt || card.title}
                        width="400"
                        height="300"
                        objectFit={card.imageFit || 'cover'}
                        objectPosition={card.imagePosition || 'center'}
                        forceObjectFit
                      />
                    </div>
                    <div className="gallery-content">
                      <h3>{card.title}</h3>
                      <p>{card.description}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="features">
        <div className="container">
          <div className="features-grid">
            <div className="feature">
              <h3><Truck className="feature-icon" aria-hidden="true" /> Envío según destino</h3>
              <p>Consulta el costo y la fecha estimada en el checkout.</p>
            </div>
            <div className="feature">
              <h3><BadgePercent className="feature-icon" aria-hidden="true" /> Precios claros</h3>
              <p>Revisa el precio y las condiciones en cada producto.</p>
            </div>
            <div className="feature">
              <h3><ShieldCheck className="feature-icon" aria-hidden="true" /> Pago en línea con Wompi</h3>
              <p>Completa el pago desde la plataforma integrada.</p>
            </div>
            <div className="feature">
              <h3><Headset className="feature-icon" aria-hidden="true" /> Canales de atención</h3>
              <p>WhatsApp, correo electrónico y formulario PQR.</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
