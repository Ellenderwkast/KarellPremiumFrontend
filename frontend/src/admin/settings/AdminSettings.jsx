import { useEffect, useState } from 'react';
import { FileText, Image, Moon, Palette, Pencil, RotateCcw, ShieldCheck, Sun, Upload, X } from 'lucide-react';
import { adminSettingsService } from '../../services/api';
import WysiwygEditor from '../contents/WysiwygEditor';
import { privacyPolicyText, termsOfServiceText } from '../../legal/legalDocumentContent';
import { legalTextToHtml, normalizeSavedLegalContent, sanitizeLegalHtml } from '../../utils/legalContentUtils';
import './adminSettings.css';
import '../contents/contentForm.css';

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

const LEGAL_DOCUMENT_LABELS = {
  terms: 'Términos de servicio',
  privacy: 'Política de privacidad'
};
const today = new Date().toLocaleDateString('es-CO', {
  day: 'numeric',
  month: 'long',
  year: 'numeric'
});
const DEFAULT_LEGAL_CONTENT = {
  terms: legalTextToHtml(termsOfServiceText, today),
  privacy: legalTextToHtml(privacyPolicyText, today)
};

function AdminSettings({ preferences, onSavePreferences }) {
  const [draft, setDraft] = useState(preferences);
  const [background, setBackground] = useState(null);
  const [loadingBackground, setLoadingBackground] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [legalContent, setLegalContent] = useState(DEFAULT_LEGAL_CONTENT);
  const [legalUpdatedAt, setLegalUpdatedAt] = useState(null);
  const [loadingLegal, setLoadingLegal] = useState(true);
  const [editingDocument, setEditingDocument] = useState(null);
  const [legalDraft, setLegalDraft] = useState('');
  const [savingLegal, setSavingLegal] = useState(false);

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

  useEffect(() => {
    let active = true;
    adminSettingsService.getLegalContent()
      .then(response => {
        if (!active || !response.data) return;
        setLegalContent(previous => ({
          terms: response.data.terms ? normalizeSavedLegalContent(response.data.terms) : previous.terms,
          privacy: response.data.privacy ? normalizeSavedLegalContent(response.data.privacy) : previous.privacy
        }));
        setLegalUpdatedAt(response.data.updatedAt || null);
      })
      .catch(error => {
        console.error('Error cargando los documentos legales en configuración:', error);
        if (active) {
          setMessage({ type: 'error', text: 'No se pudieron cargar los documentos legales guardados.' });
        }
      })
      .finally(() => {
        if (active) setLoadingLegal(false);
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

  const openLegalEditor = document => {
    setEditingDocument(document);
    setLegalDraft(normalizeSavedLegalContent(legalContent[document]));
  };

  const saveLegalDocument = async () => {
    if (!editingDocument) return;
    const safeContent = normalizeSavedLegalContent(legalDraft);
    if (!safeContent.replace(/<[^>]*>/g, '').trim()) {
      setMessage({ type: 'error', text: 'El documento no puede quedar vacío.' });
      return;
    }
    if (safeContent.length > 80000 || new Blob([safeContent]).size > 90 * 1024) {
      setMessage({ type: 'error', text: 'El documento supera el límite de 80.000 caracteres o 90 KB.' });
      return;
    }

    setSavingLegal(true);
    setMessage(null);
    try {
      const response = await adminSettingsService.updateLegalContent(editingDocument, safeContent);
      setLegalContent(previous => ({
        ...previous,
        [editingDocument]: normalizeSavedLegalContent(response.data[editingDocument] || safeContent)
      }));
      setLegalUpdatedAt(response.data.updatedAt || new Date().toISOString());
      setEditingDocument(null);
      setMessage({ type: 'success', text: `${LEGAL_DOCUMENT_LABELS[editingDocument]} guardados correctamente.` });
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.response?.data?.message || `No se pudo guardar ${LEGAL_DOCUMENT_LABELS[editingDocument].toLowerCase()}.`
      });
    } finally {
      setSavingLegal(false);
    }
  };

  const closeLegalEditor = () => {
    if (!savingLegal) setEditingDocument(null);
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

      <section className="admin-settings-card" aria-labelledby="admin-settings-legal-title">
        <div className="admin-settings-card-heading">
          <span className="admin-settings-heading-icon"><ShieldCheck size={20} aria-hidden="true" /></span>
          <div>
            <h2 id="admin-settings-legal-title">Términos y privacidad</h2>
            <p>Consulta y actualiza los documentos legales que ven tus clientes en la tienda.</p>
          </div>
        </div>

        <div className="admin-settings-legal-grid">
          {[
            { key: 'terms', Icon: FileText },
            { key: 'privacy', Icon: ShieldCheck }
          ].map(({ key, Icon }) => (
            <article className="admin-settings-legal-document" key={key}>
              <div className="admin-settings-legal-document-title">
                <Icon size={18} aria-hidden="true" />
                <h3>{LEGAL_DOCUMENT_LABELS[key]}</h3>
              </div>
              <p className="admin-settings-legal-preview">
                {loadingLegal
                  ? 'Cargando documento…'
                  : legalContent[key].replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 230)}
                {!loadingLegal && '…'}
              </p>
              <div className="admin-settings-legal-footer">
                <small>
                  {legalUpdatedAt
                    ? `Guardado: ${new Date(legalUpdatedAt).toLocaleDateString('es-CO')}`
                    : 'Aún no se han realizado cambios'}
                </small>
                <button type="button" className="admin-settings-reset-button" onClick={() => openLegalEditor(key)} disabled={loadingLegal}>
                  <Pencil size={15} aria-hidden="true" />
                  Editar
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {editingDocument && (
        <div className="admin-settings-modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) closeLegalEditor();
        }}>
          <section
            className="admin-settings-legal-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-settings-legal-modal-title"
          >
            <header className="admin-settings-legal-modal-header">
              <div>
                <span className="admin-settings-eyebrow">Editor legal</span>
                <h2 id="admin-settings-legal-modal-title">{LEGAL_DOCUMENT_LABELS[editingDocument]}</h2>
                <p>Los cambios se publicarán en la página de la tienda al guardar.</p>
              </div>
              <button type="button" className="admin-settings-modal-close" onClick={closeLegalEditor} aria-label="Cerrar editor" disabled={savingLegal}>
                <X size={20} aria-hidden="true" />
              </button>
            </header>
            <WysiwygEditor value={legalDraft} onChange={setLegalDraft} />
            <footer className="admin-settings-legal-modal-actions">
              <button type="button" className="admin-settings-reset-button" onClick={closeLegalEditor} disabled={savingLegal}>
                Cancelar
              </button>
              <button type="button" className="admin-settings-primary" onClick={saveLegalDocument} disabled={savingLegal}>
                {savingLegal ? 'Guardando…' : 'Guardar y publicar'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  );
}

export default AdminSettings;
