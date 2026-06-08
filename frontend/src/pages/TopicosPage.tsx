import { BookOpen, Construction } from 'lucide-react';

export default function TopicosPage() {
  return (
    <div>
      <div className="page-header">
        <h1>Tópicos de Estudo</h1>
        <p>Todos os tópicos extraídos dos seus editais</p>
      </div>

      <div className="glass-card hero-section">
        <div className="hero-content">
          <div className="hero-icon">
            <BookOpen size={36} color="white" />
          </div>
          <h2 className="hero-title">Tópicos de Estudo</h2>
          <p className="hero-subtitle">
            Quando você processar um edital, todos os tópicos do conteúdo
            programático aparecerão aqui organizados por disciplina e prioridade.
          </p>
          <div className="flex items-center gap-sm" style={{ justifyContent: 'center' }}>
            <Construction size={16} className="text-warning" />
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>
              Processe um edital para ver os tópicos aqui
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
