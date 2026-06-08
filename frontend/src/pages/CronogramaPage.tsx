import { CalendarDays, Construction } from 'lucide-react';

export default function CronogramaPage() {
  return (
    <div>
      <div className="page-header">
        <h1>Cronograma de Estudos</h1>
        <p>Seu plano de estudos personalizado</p>
      </div>

      <div className="glass-card hero-section">
        <div className="hero-content">
          <div className="hero-icon">
            <CalendarDays size={36} color="white" />
          </div>
          <h2 className="hero-title">Cronograma Inteligente</h2>
          <p className="hero-subtitle">
            Após processar um edital, a IA gerará um cronograma de estudos
            personalizado baseado na data da prova, seus horários disponíveis e
            a prioridade dos tópicos.
          </p>
          <div className="flex items-center gap-sm" style={{ justifyContent: 'center' }}>
            <Construction size={16} className="text-warning" />
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>
              Processe um edital para gerar seu cronograma
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
