import LegalDocument from '../components/LegalDocument';
import { termsOfServiceText } from '../legal/legalDocumentContent';
import '../styles/terms.css';

function TermsOfService() {
  return (
    <LegalDocument
      title="Términos y condiciones de compra"
      description="Consulta los términos y condiciones de compra de Karell Premium, incluidos pagos, envíos, retracto y garantía."
      className="terms-container"
      sectionClassName="terms"
      documentKey="terms"
      documentText={termsOfServiceText}
    />
  );
}

export default TermsOfService;
