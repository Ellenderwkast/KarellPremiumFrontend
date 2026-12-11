import { useEffect, useState } from 'react';
import { Image, Moon, Palette, RotateCcw, Sun, Upload } from 'lucide-react';
import { adminSettingsService } from '../../services/api';
import './adminSettings.css';

const ACCENTS = [
  { id: 'indigo', label: 'Azul índigo', color: '#4f46e5' },
  { id: 'rose', label: 'Rosa', color: '#e11d48' },
  { id: 'violet', label: 'Violeta', color: '#9333ea' },
  { id: 'emerald', label: 'Esmeralda', color: '#059669' },
  { id: 'coral', label: 'Coral', color: '#ea580c' }
];

const DESIGNS = [
  { id: 'classic', label: 'Clásico', description: 'Interfaz limpia y equilibrada' },
  { id: 'soft', label: 'Suave', description: 'Superficies amables y redondeadas' },
  { id: 'modern', label: 'Moderno', description: 'Contraste y estructura definida' }
];

function AdminSettings({ preferences, onSavePreferences }) {
  const [draft, setDraft] = useState(preferences);
  const [background, setBackground] = useState(null);
  const [loadingBackground, setLoadingBackground] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => {
    setDraft(preferences);
  }, [preferences]);

  useEffect(() => {
    let active = true;
    adminSettingsService.getHomepageBackground()
      .then(response => {
        if (active) setBackground(response.data);
      })
      .catch(error => {
        console.error('Error cargando el fondo de inicio en configuración:', error);
        if (active) setMessage({ type: 'error', text: 'No se pudo cargar el fondo actual de la página principal.' });
      })
      .finally(() => {
        if (active) setLoadingBackground(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const savePreferences = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await onSavePreferences(draft);
      setMessage({ type: 'success', text: 'Preferencias guardadas para tu cuenta de administrador.' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudieron guardar tus preferencias.'
      });
    } finally {
      setSaving(false);
    }
  };

  const uploadBackground = async file => {
    if (!file) return;
    const acceptedTypes = ['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm'];
    if (!acceptedTypes.includes(file.type)) {
      setMessage({ type: 'error', text: 'Selecciona una imagen JPG, PNG o WebP, o un video MP4 o WebM.' });
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setMessage({ type: 'error', text: 'El archivo no puede superar los 100 MB.' });
      return;
    }

    setUploading(true);
    setMessage(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const response = await adminSettingsService.uploadHomepageBackground(formData);
      setBackground(response.data);
      setMessage({ type: 'success', text: 'El fondo de inicio se actualizó correctamente.' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo actualizar el fondo de inicio.'
      });
    } finally {
      setUploading(false);
    }
  };

  const resetBackground = async () => {
    setUploading(true);
    setMessage(null);
    try {
      await adminSettingsService.resetHomepageBackground();
      setBackground(null);
      setMessage({ type: 'success', text: 'Se restauró el video original de la página principal.' });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || 'No se pudo restaurar el fondo predeterminado.'
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="admin-settings">
      <header className="admin-settings-heading">
        <span className="admin-settings-eyebrow">Personalización</span>
        <h1>Configuración</h1>
        <p>Adapta el panel a tu estilo y actualiza el ambiente de la página principal.</p>
      </header>

      {message && (
        <div className={`admin-settings-message admin-settings-message--${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          {message.text}
        </div>
      )}

      <section className="admin-settings-card" aria-labelledby="admin-settings-appearance-title">
        <div className="admin-settings-card-heading">
          <span className="admin-settings-heading-icon"><Palette size={20} aria-hidden="true" /></span>
          <div>
            <h2 id="admin-settings-appearance-title">Apariencia del panel</h2>
            <p>Estas preferencias se guardan únicamente en tu cuenta de administrador.</p>
          </div>
        </div>

        <div className="admin-settings-group">
          <h3>Modo de visualización</h3>
          <div className="admin-settings-choice-grid admin-settings-theme-choices">
            {[
              { id: 'light', label: 'Modo claro', Icon: Sun },
              { id: 'dark', label: 'Modo noche', Icon: Moon }
            ].map(({ id, label, Icon }) => (
              <button
                type="button"
                key={id}
                className={`admin-settings-choice${draft.theme === id ? ' is-selected' : ''}`}
                aria-pressed={draft.theme === id}
                onClick={() => setDraft(previous => ({ ...previous, theme: id }))}
              >
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="admin-settings-group">
          <h3>Color de acento</h3>
          <div className="admin-settings-accent-grid">
            {ACCENTS.map(accent => (
              <button
                type="button"
                key={accent.id}
                className={`admin-settings-accent${draft.accent === accent.id ? ' is-selected' : ''}`}
                aria-pressed={draft.accent === accent.id}
                onClick={() => setDraft(previous => ({ ...previous, accent: accent.id }))}
              >
                <span className="admin-settings-color-swatch" style={{ '--swatch-color': accent.color }} />
                <span>{accent.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="admin-settings-group">
          <h3>Estilo visual</h3>
          <div className="admin-settings-choice-grid admin-settings-design-choices">
            {DESIGNS.map(design => (
              <button
                type="button"
                key={design.id}
                className={`admin-settings-choice admin-settings-design-choice${draft.design === design.id ? ' is-selected' : ''}`}
                aria-pressed={draft.design === design.id}
                onClick={() => setDraft(previous => ({ ...previous, design: design.id }))}
              >
                <strong>{design.label}</strong>
                <span>{design.description}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="admin-settings-actions">
          <button type="button" className="admin-settings-primary" onClick={savePreferences} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar apariencia'}
          </button>
        </div>
      </section>

      <section className="admin-settings-card" aria-labelledby="admin-settings-background-title">
        <div className="admin-settings-card-heading">
          <span className="admin-settings-heading-icon"><Image size={20} aria-hidden="true" /></span>
          <div>
            <h2 id="admin-settings-background-title">Fondo de la página principal</h2>
            <p>Usa un video o una imagen para acompañar campañas y celebraciones. El contenido de la página conserva su diseño.</p>
          </div>
        </div>

        <div className="admin-settings-background-preview">
          {loadingBackground ? (
            <span>Cargando fondo actual…</span>
          ) : background?.type === 'image' ? (
            <img src={background.url} alt="Vista previa del fondo de inicio" />
          ) : background?.type === 'video' ? (
            <video src={background.url} muted playsInline controls />
          ) : (
            <video src="/descubre/video22.mp4" muted playsInline controls />
          )}
        </div>

        <div className="admin-settings-background-actions">
          <label className="admin-settings-upload-button">
            <Upload size={17} aria-hidden="true" />
            <span>{uploading ? 'Procesando…' : 'Subir video o imagen'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
              disabled={uploading}
              onChange={event => {
                uploadBackground(event.target.files?.[0]);
                event.target.value = '';
              }}
            />
          </label>
          {background && (
            <button type="button" className="admin-settings-reset-button" onClick={resetBackground} disabled={uploading}>
              <RotateCcw size={16} aria-hidden="true" />
              Restaurar video original
            </button>
          )}
        </div>
        <small>Imágenes JPG, PNG o WebP y videos MP4 o WebM, máximo 100 MB. Los cambios se aplican a todos los visitantes.</small>
      </section>
    </section>
  );
}

export default AdminSettings;
