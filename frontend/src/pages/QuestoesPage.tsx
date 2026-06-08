import { HelpCircle, Construction } from 'lucide-react';

export default function QuestoesPage() {
  return (
    <div>
      <div className="page-header">
        <h1>Questões</h1>
        <p>Pratique com questões geradas no estilo da sua banca</p>
      </div>

      <div className="glass-card hero-section">
        <div className="hero-content">
          <div className="hero-icon">
            <HelpCircle size={36} color="white" />
          </div>
          <h2 className="hero-title">Banco de Questões</h2>
          <p className="hero-subtitle">
            A IA gerará questões personalizadas no estilo da banca examinadora
            do seu concurso. Pratique com questões de múltipla escolha,
            certo/errado e discursivas.
          </p>
          <div className="flex items-center gap-sm" style={{ justifyContent: 'center' }}>
            <Construction size={16} className="text-warning" />
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>
              Processe um edital para gerar questões
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
