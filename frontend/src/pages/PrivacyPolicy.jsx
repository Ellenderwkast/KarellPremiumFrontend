import LegalDocument from '../components/LegalDocument';
import { privacyPolicyText } from '../legal/legalDocumentContent';
import '../styles/privacy.css';

function PrivacyPolicy() {
  return (
    <LegalDocument
      title="Política de tratamiento de datos personales y privacidad"
      description="Conoce cómo Karell Premium trata y protege tus datos personales, así como tus derechos y canales para ejercerlos."
      className="privacy-container"
      sectionClassName="privacy"
      documentKey="privacy"
      documentText={privacyPolicyText}
    />
  );
}

export default PrivacyPolicy;
