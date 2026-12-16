import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import SEO from '../components/SEO';
import { pqrService } from '../services/api';
import '../styles/pqr.css';

const INITIAL_FORM = {
  name: '',
  email: '',
  topic: 'Consulta',
  orderNumber: '',
  message: '',
  privacyAccepted: false
};

function PqrPage() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  const handleChange = event => {
    const { name, value, checked, type } = event.target;
    setForm(previous => ({ ...previous, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setError('');
    setSuccess(null);
    setSubmitting(true);

    try {
      const response = await pqrService.submit(form);
      setSuccess(response.data);
      setForm(INITIAL_FORM);
    } catch (requestError) {
      console.error('Error enviando solicitud PQR:', requestError?.response?.status || 'sin respuesta');
      setError(
        requestError?.response?.data?.message ||
        'No pudimos enviar tu solicitud en este momento. Intenta de nuevo o contáctanos por WhatsApp.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pqr-page">
      <SEO
        title="Peticiones, quejas y reclamos"
        description="Envía una petición, queja o reclamo a Karell Premium y recibe una constancia con tu número de radicado."
        robots="noindex, nofollow"
      />
      <div className="container pqr-container">
        <section className="pqr-card" aria-labelledby="pqr-heading">
          <div className="pqr-heading">
            <span className="pqr-eyebrow">Atención al cliente</span>
            <h1 id="pqr-heading">Peticiones, quejas y reclamos</h1>
            <p>
              Cuéntanos cómo podemos ayudarte. Enviaremos una constancia a tu correo con un número de radicado
              para que puedas hacer seguimiento.
            </p>
          </div>

          {success ? (
            <div className="pqr-success" role="status" aria-live="polite">
              <span className="pqr-success-icon" aria-hidden="true">✓</span>
              <h2>Solicitud recibida</h2>
              <p>{success.message}</p>
              <p className="pqr-reference">
                Número de radicado <strong>{success.reference}</strong>
              </p>
              {!success.receiptSent && (
                <p className="pqr-receipt-warning">
                  No se pudo enviar la constancia por correo. Guarda el número de radicado para futuras consultas.
                </p>
              )}
              <button type="button" className="btn btn-primary" onClick={() => setSuccess(null)}>
                Enviar otra solicitud
              </button>
            </div>
          ) : (
            <form className="pqr-form" onSubmit={handleSubmit}>
              <div className="pqr-form-grid">
                <label className="pqr-field">
                  <span>Nombre completo</span>
                  <input
                    name="name"
                    type="text"
                    value={form.name}
                    onChange={handleChange}
                    autoComplete="name"
                    minLength={2}
                    maxLength={120}
                    required
                  />
                </label>
                <label className="pqr-field">
                  <span>Correo electrónico</span>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    autoComplete="email"
                    maxLength={254}
                    required
                  />
                </label>
                <label className="pqr-field">
                  <span>Tipo de solicitud</span>
                  <select name="topic" value={form.topic} onChange={handleChange} required>
                    <option>Consulta</option>
                    <option>Queja</option>
                    <option>Reclamo</option>
                    <option>Garantía</option>
                    <option>Retracto</option>
                    <option>Reversión del pago</option>
                    <option>Otro</option>
                  </select>
                </label>
                <label className="pqr-field">
                  <span>Número de pedido <small>(opcional)</small></span>
                  <input
                    name="orderNumber"
                    type="text"
                    value={form.orderNumber}
                    onChange={handleChange}
                    maxLength={80}
                  />
                </label>
                <label className="pqr-field pqr-field-full">
                  <span>Describe tu solicitud</span>
                  <textarea
                    name="message"
                    value={form.message}
                    onChange={handleChange}
                    minLength={20}
                    maxLength={5000}
                    rows={6}
                    required
                    placeholder="Incluye los detalles necesarios para que podamos ayudarte."
                  />
                  <small>{form.message.length}/5000 caracteres</small>
                </label>
              </div>

              <label className="pqr-consent">
                <input
                  name="privacyAccepted"
                  type="checkbox"
                  checked={form.privacyAccepted}
                  onChange={handleChange}
                  required
                />
                <span>
                  Autorizo el tratamiento de mis datos para gestionar esta solicitud, según la{' '}
                  <Link to="/privacy">Política de privacidad</Link>.
                </span>
              </label>

              {error && <div className="pqr-error" role="alert">{error}</div>}

              <button className="btn btn-primary pqr-submit" type="submit" disabled={submitting}>
                {submitting ? 'Enviando solicitud…' : 'Enviar solicitud'}
              </button>
              <p className="pqr-privacy-note">
                No incluyas datos financieros completos ni contraseñas en este formulario.
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}

export default PqrPage;
