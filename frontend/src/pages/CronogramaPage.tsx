import { useState, useEffect } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Circle,
  Clock,
  BookOpen,
  Calendar,
  AlertCircle,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import type { Edital, Cronograma, SessaoEstudo, DataImportante } from '../types';
import api from '../services/api';

export default function CronogramaPage() {
  const [editais, setEditais] = useState<Edital[]>([]);
  const [selectedEditalId, setSelectedEditalId] = useState<string>('');
  const [cronograma, setCronograma] = useState<Cronograma | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSessao, setLoadingSessao] = useState<string | null>(null);

  // Estados do Calendário
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  
  // Estado para anotações temporárias
  const [anotacoesTemp, setAnotacoesTemp] = useState<Record<string, string>>({});

  useEffect(() => {
    loadEditais();
  }, []);

  useEffect(() => {
    if (selectedEditalId) {
      loadCronograma(selectedEditalId);
    } else {
      setCronograma(null);
      setLoading(false);
    }
  }, [selectedEditalId]);

  const loadEditais = async () => {
    try {
      const { data } = await api.get('/editais/');
      const list = data.results || data;
      setEditais(list);
      if (list.length > 0) {
        setSelectedEditalId(list[0].id);
      } else {
        setLoading(false);
      }
    } catch (err) {
      console.error('Erro ao buscar editais:', err);
      setLoading(false);
    }
  };

  const loadCronograma = async (editalId: string) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/editais/${editalId}/`);
      // O detail do edital traz a lista de cronogramas com sessões associadas
      if (data.cronogramas && data.cronogramas.length > 0) {
        setCronograma(data.cronogramas[0]);
      } else {
        setCronograma(null);
      }
    } catch (err) {
      console.error('Erro ao buscar cronograma:', err);
      setCronograma(null);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleSessao = async (sessao: SessaoEstudo) => {
    setLoadingSessao(sessao.id);
    try {
      const updatedConcluida = !sessao.concluida;
      await api.patch(`/sessoes/${sessao.id}/`, {
        concluida: updatedConcluida,
      });

      // Recarregar cronograma para atualizar o progresso
      if (selectedEditalId) {
        await loadCronograma(selectedEditalId);
      }
    } catch (err) {
      console.error('Erro ao atualizar sessão:', err);
    } finally {
      setLoadingSessao(null);
    }
  };

  const handleSaveAnotacoes = async (sessaoId: string) => {
    const anotacao = anotacoesTemp[sessaoId];
    if (anotacao === undefined) return;
    
    try {
      await api.patch(`/sessoes/${sessaoId}/`, {
        anotacoes: anotacao,
      });
      alert('Anotações salvas com sucesso!');
      if (selectedEditalId) {
        loadCronograma(selectedEditalId);
      }
    } catch (err) {
      console.error('Erro ao salvar anotações:', err);
    }
  };

  // Helper de Calendário
  const getDaysInMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    return new Date(year, month + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    const year = date.getFullYear();
    const month = date.getMonth();
    return new Date(year, month, 1).getDay();
  };

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthNames = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];

  // Agrupamento de informações por data
  const sessoesPorData: Record<string, SessaoEstudo[]> = {};
  if (cronograma && cronograma.sessoes) {
    cronograma.sessoes.forEach((sessao) => {
      const dateStr = sessao.data;
      if (!sessoesPorData[dateStr]) {
        sessoesPorData[dateStr] = [];
      }
      sessoesPorData[dateStr].push(sessao);
    });
  }

  // Filtrar datas importantes do edital selecionado
  const editalSelecionado = editais.find((e) => e.id === selectedEditalId);
  const datasImportantesPorData: Record<string, DataImportante[]> = {};
  if (editalSelecionado && editalSelecionado.datas_importantes) {
    editalSelecionado.datas_importantes.forEach((di) => {
      if (di.data) {
        const dateStr = di.data;
        if (!datasImportantesPorData[dateStr]) {
          datasImportantesPorData[dateStr] = [];
        }
        datasImportantesPorData[dateStr].push(di);
      }
    });
  }

  // Estatísticas Rápidas
  const totalSessoes = cronograma?.sessoes?.length || 0;
  const sessoesConcluidas = cronograma?.sessoes?.filter((s) => s.concluida).length || 0;
  const totalHorasEstudo = Math.round((totalSessoes * 120) / 60);
  const horasConcluidas = Math.round((sessoesConcluidas * 120) / 60);

  // Renderização da grade do calendário
  const renderCalendarDays = () => {
    const daysInMonth = getDaysInMonth(currentDate);
    const firstDay = getFirstDayOfMonth(currentDate);
    const days = [];

    // Células vazias do mês anterior
    for (let i = 0; i < firstDay; i++) {
      days.push(<div key={`empty-${i}`} className="calendar-day empty"></div>);
    }

    // Dias do mês atual
    for (let day = 1; day <= daysInMonth; day++) {
      const year = currentDate.getFullYear();
      const month = String(currentDate.getMonth() + 1).padStart(2, '0');
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${year}-${month}-${dayStr}`;

      const sessoesDia = sessoesPorData[dateStr] || [];
      const datasImpDia = datasImportantesPorData[dateStr] || [];

      const temSessoes = sessoesDia.length > 0;
      const temConcluidas = temSessoes && sessoesDia.every((s) => s.concluida);
      const temMetadeConcluida = temSessoes && sessoesDia.some((s) => s.concluida) && !temConcluidas;
      const temDatasImp = datasImpDia.length > 0;

      const isToday = new Date().toDateString() === new Date(year, currentDate.getMonth(), day).toDateString();
      const isSelected = selectedDateStr === dateStr;

      let dayClass = 'calendar-day';
      if (isToday) dayClass += ' today';
      if (isSelected) dayClass += ' selected';
      if (temConcluidas) dayClass += ' status-done';
      else if (temMetadeConcluida) dayClass += ' status-partial';
      else if (temSessoes) dayClass += ' status-pending';

      days.push(
        <div
          key={`day-${day}`}
          className={dayClass}
          onClick={() => {
            setSelectedDateStr(dateStr);
            // Inicializar anotações se existirem
            sessoesDia.forEach(s => {
              if (anotacoesTemp[s.id] === undefined) {
                setAnotacoesTemp(prev => ({ ...prev, [s.id]: s.anotacoes || '' }));
              }
            });
          }}
        >
          <span className="day-number">{day}</span>
          <div className="day-indicators">
            {temDatasImp && <span className="indicator indicator-event" title="Data Importante" />}
            {temSessoes && <span className="indicator indicator-study" title="Sessão de Estudos" />}
          </div>
        </div>
      );
    }

    return days;
  };

  if (loading && editais.length === 0) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando seu plano de estudos...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1>Cronograma de Estudos</h1>
          <p>Acompanhe suas matérias e não perca prazos</p>
        </div>

        {editais.length > 0 && (
          <div className="flex items-center gap-sm">
            <span className="text-muted" style={{ fontSize: '0.85rem' }}>Edital Ativo:</span>
            <select
              className="form-select"
              style={{ width: '240px', padding: '0.4rem 0.8rem' }}
              value={selectedEditalId}
              onChange={(e) => setSelectedEditalId(e.target.value)}
            >
              {editais.map((edital) => (
                <option key={edital.id} value={edital.id}>
                  {edital.titulo}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {editais.length === 0 ? (
        <div className="glass-card hero-section" style={{ padding: '3.5rem 2rem' }}>
          <div className="hero-content">
            <div className="hero-icon">
              <CalendarDays size={36} color="white" />
            </div>
            <h2 className="hero-title">Monte seu Cronograma</h2>
            <p className="hero-subtitle">
              Nenhum edital cadastrado no sistema. Vá até a seção "Meus Editais"
              para enviar o PDF do seu concurso e a IA montará todo o plano de estudos!
            </p>
          </div>
        </div>
      ) : !cronograma ? (
        <div className="glass-card hero-section" style={{ padding: '3.5rem 2rem' }}>
          <div className="hero-content">
            <div className="hero-icon">
              <Sparkles size={36} color="white" />
            </div>
            <h2 className="hero-title">Gerando Cronograma...</h2>
            <p className="hero-subtitle">
              Seu edital ainda está pendente ou processando. Clique no botão
              "Processar" na página "Meus Editais" para gerar o cronograma de estudos automático.
            </p>
          </div>
        </div>
      ) : (
        <div className="cronograma-container">
          {/* Coluna Esquerda: Estatísticas e Calendário */}
          <div className="cronograma-col-main">
            {/* Stats Cards */}
            <div className="stats-grid" style={{ marginBottom: 'var(--spacing-md)' }}>
              <div className="stat-card">
                <div className="stat-header">
                  <span className="stat-title">Horas de Estudo</span>
                  <div className="stat-icon" style={{ backgroundColor: 'rgba(99,102,241,0.1)' }}>
                    <Clock size={18} color="var(--color-accent-primary)" />
                  </div>
                </div>
                <div className="stat-value">{horasConcluidas}h <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>/ {totalHorasEstudo}h</span></div>
                <p className="stat-desc">Planejadas para o período</p>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <span className="stat-title">Progresso do Edital</span>
                  <div className="stat-icon" style={{ backgroundColor: 'rgba(16,185,129,0.1)' }}>
                    <BookOpen size={18} color="#10b981" />
                  </div>
                </div>
                <div className="stat-value">{cronograma.progresso}%</div>
                <div className="progress-bar" style={{ marginTop: '8px', height: '6px' }}>
                  <div className="progress-bar-fill" style={{ width: `${cronograma.progresso}%`, backgroundColor: '#10b981' }} />
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-header">
                  <span className="stat-title">Sessões Concluídas</span>
                  <div className="stat-icon" style={{ backgroundColor: 'rgba(245,158,11,0.1)' }}>
                    <CheckCircle2 size={18} color="#f59e0b" />
                  </div>
                </div>
                <div className="stat-value">{sessoesConcluidas} <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>/ {totalSessoes}</span></div>
                <p className="stat-desc">Aulas estudadas e resumidas</p>
              </div>
            </div>

            {/* Calendário */}
            <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
              <div className="calendar-header">
                <h3>
                  {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
                </h3>
                <div className="flex gap-sm">
                  <button className="btn btn-ghost btn-sm" onClick={handlePrevMonth}>
                    <ChevronLeft size={18} />
                  </button>
                  <button className="btn btn-ghost btn-sm" onClick={handleNextMonth}>
                    <ChevronRight size={18} />
                  </button>
                </div>
              </div>

              <div className="calendar-weekdays">
                <div>Dom</div>
                <div>Seg</div>
                <div>Ter</div>
                <div>Qua</div>
                <div>Qui</div>
                <div>Sex</div>
                <div>Sáb</div>
              </div>

              <div className="calendar-grid">{renderCalendarDays()}</div>

              <div className="calendar-legend">
                <div className="legend-item">
                  <span className="legend-dot" style={{ backgroundColor: 'var(--color-accent-primary)' }} />
                  <span>Sessões Pendentes</span>
                </div>
                <div className="legend-item">
                  <span className="legend-dot" style={{ backgroundColor: '#10b981' }} />
                  <span>Sessões Concluídas</span>
                </div>
                <div className="legend-item">
                  <span className="legend-dot animate-pulse" style={{ backgroundColor: 'var(--color-accent-secondary)' }} />
                  <span>Datas Importantes</span>
                </div>
              </div>
            </div>
          </div>

          {/* Coluna Direita: Agenda do Dia Selecionado */}
          <div className="cronograma-col-sidebar">
            <div className="glass-card" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
              <div className="sidebar-header" style={{ paddingBottom: 'var(--spacing-md)', borderBottom: '1px solid var(--color-border)' }}>
                <div className="flex items-center gap-sm text-primary mb-xs">
                  <Calendar size={18} />
                  <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Agenda do Dia</span>
                </div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>
                  {new Date(selectedDateStr + 'T00:00:00').toLocaleDateString('pt-BR', {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                  })}
                </h3>
              </div>

              <div className="sidebar-body" style={{ flex: 1, overflowY: 'auto', marginTop: 'var(--spacing-md)' }}>
                {/* Datas Importantes do Dia */}
                {(datasImportantesPorData[selectedDateStr] || []).map((di) => (
                  <div key={di.id} className="event-banner animate-slide-in">
                    <AlertCircle size={16} />
                    <div>
                      <strong>Aviso do Edital:</strong> {di.descricao}
                    </div>
                  </div>
                ))}

                {/* Sessões de Estudo */}
                {(!sessoesPorData[selectedDateStr] || sessoesPorData[selectedDateStr].length === 0) ? (
                  <div className="empty-day-state">
                    <p>Nenhuma sessão de estudos planejada para hoje.</p>
                    <span className="text-muted">Aproveite para revisar ou descansar!</span>
                  </div>
                ) : (
                  sessoesPorData[selectedDateStr].map((sessao) => (
                    <div key={sessao.id} className={`study-task-card animate-slide-in ${sessao.concluida ? 'completed' : ''}`}>
                      <div className="task-header">
                        <button
                          className="task-checkbox-btn"
                          onClick={() => handleToggleSessao(sessao)}
                          disabled={loadingSessao === sessao.id}
                        >
                          {sessao.concluida ? (
                            <CheckCircle2 size={22} color="#10b981" />
                          ) : (
                            <Circle size={22} color="var(--color-text-muted)" />
                          )}
                        </button>
                        <div style={{ flex: 1 }}>
                          <span className="task-discipline">{sessao.topico_disciplina || 'Disciplina'}</span>
                          <h4 className="task-title">{sessao.topico_nome}</h4>
                        </div>
                      </div>

                      <div className="task-meta">
                        <div className="task-meta-item">
                          <Clock size={13} />
                          <span>{sessao.duracao_minutos} min</span>
                        </div>
                      </div>

                      {/* Caixa de Anotações */}
                      <div className="task-notes-container">
                        <div className="flex items-center gap-xs mb-xs">
                          <MessageSquare size={12} className="text-muted" />
                          <span className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 500 }}>Anotações da Sessão</span>
                        </div>
                        <textarea
                          className="task-notes-textarea"
                          placeholder="Digite fórmulas, dúvidas ou resumos desta aula..."
                          value={anotacoesTemp[sessao.id] ?? ''}
                          onChange={(e) => setAnotacoesTemp({ ...anotacoesTemp, [sessao.id]: e.target.value })}
                        />
                        <button
                          className="btn btn-ghost btn-sm"
                          style={{ alignSelf: 'flex-end', marginTop: '6px', fontSize: '0.72rem', padding: '2px 8px' }}
                          onClick={() => handleSaveAnotacoes(sessao.id)}
                        >
                          Salvar notas
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
