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
  Trash2,
  Edit2,
  Plus,
} from 'lucide-react';
import type { Cronograma, SessaoEstudo } from '../types';
import api from '../services/api';
import { useEdital } from '../context/EditalContext';

export default function CronogramaPage() {
  const { editalAtivo } = useEdital();
  const selectedEditalId = editalAtivo?.id ?? '';

  const [cronograma, setCronograma] = useState<Cronograma | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSessao, setLoadingSessao] = useState<string | null>(null);

  // Estados do Calendário
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  
  // Estados para anotações, resumos e questões resolvidas temporárias
  const [anotacoesTemp, setAnotacoesTemp] = useState<Record<string, string>>({});
  const [resumosTemp, setResumosTemp] = useState<Record<string, string>>({});
  const [questoesTemp, setQuestoesTemp] = useState<Record<string, number>>({});
  const [editingSessaoTopicId, setEditingSessaoTopicId] = useState<Record<string, boolean>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showAddSessao, setShowAddSessao] = useState(false);
  const [addSessaoTopico, setAddSessaoTopico] = useState('');
  const [addSessaoDuracao, setAddSessaoDuracao] = useState(120);
  const [savingAddSessao, setSavingAddSessao] = useState(false);

  useEffect(() => {
    if (selectedEditalId) {
      loadCronograma(selectedEditalId);
    } else {
      setCronograma(null);
      setLoading(false);
    }
  }, [selectedEditalId]);

  const loadCronograma = async (editalId: string) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/editais/${editalId}/`);
      // O detail do edital traz a lista de cronogramas com sessões associadas
      if (data.cronogramas && data.cronogramas.length > 0) {
        const cro = data.cronogramas[0];
        setCronograma(cro);
        
        // Inicializar estados temporários para todas as sessões
        const notes: Record<string, string> = {};
        const resumos: Record<string, string> = {};
        const quest: Record<string, number> = {};
        cro.sessoes.forEach((s: SessaoEstudo) => {
          notes[s.id] = s.anotacoes || '';
          resumos[s.id] = s.resumo || '';
          quest[s.id] = s.questoes_resolvidas || 0;
        });
        setAnotacoesTemp(notes);
        setResumosTemp(resumos);
        setQuestoesTemp(quest);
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

  const handleSaveSessaoDetalhes = async (sessaoId: string) => {
    const anotacao = anotacoesTemp[sessaoId] ?? '';
    const resumo = resumosTemp[sessaoId] ?? '';
    const questoes = questoesTemp[sessaoId] ?? 0;
    
    try {
      await api.patch(`/sessoes/${sessaoId}/`, {
        anotacoes: anotacao,
        resumo: resumo,
        questoes_resolvidas: questoes,
      });
      alert('Informações da sessão salvas com sucesso!');
      if (selectedEditalId) {
        await loadCronograma(selectedEditalId);
      }
    } catch (err) {
      console.error('Erro ao salvar detalhes da sessão:', err);
      alert('Erro ao salvar os detalhes da sessão.');
    }
  };

  const handleDeleteSessao = async (sessaoId: string) => {
    try {
      await api.delete(`/sessoes/${sessaoId}/`);
      if (selectedEditalId) {
        await loadCronograma(selectedEditalId);
      }
    } catch (err) {
      console.error('Erro ao excluir sessão:', err);
      alert('Erro ao excluir a sessão.');
    }
  };

  const handleChangeSessaoTopic = async (sessaoId: string, topicoId: string) => {
    try {
      await api.patch(`/sessoes/${sessaoId}/`, {
        topico: topicoId,
      });
      // Fechar edição de tópico
      setEditingSessaoTopicId(prev => ({ ...prev, [sessaoId]: false }));
      if (selectedEditalId) {
        await loadCronograma(selectedEditalId);
      }
    } catch (err) {
      console.error('Erro ao mudar tópico da sessão:', err);
      alert('Erro ao mudar o assunto do estudo.');
    }
  };

  const handleAddSessao = async () => {
    if (!addSessaoTopico || !cronograma) return;
    setSavingAddSessao(true);
    try {
      await api.post('/sessoes/', {
        cronograma: cronograma.id,
        topico: addSessaoTopico,
        data: selectedDateStr,
        duracao_minutos: addSessaoDuracao,
        concluida: false,
      });
      setShowAddSessao(false);
      setAddSessaoTopico('');
      if (selectedEditalId) await loadCronograma(selectedEditalId);
    } catch (err) {
      console.error('Erro ao adicionar sessão:', err);
      alert('Erro ao adicionar sessão.');
    } finally {
      setSavingAddSessao(false);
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
  const datasImportantesPorData: Record<string, { id: string; descricao: string; data: string | null; data_texto: string; criado_em: string; edital: string }[]> = {};
  if (editalAtivo && editalAtivo.datas_importantes) {
    editalAtivo.datas_importantes.forEach((di) => {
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
            // Inicializar dados temporários se existirem
            sessoesDia.forEach(s => {
              if (anotacoesTemp[s.id] === undefined) {
                setAnotacoesTemp(prev => ({ ...prev, [s.id]: s.anotacoes || '' }));
              }
              if (resumosTemp[s.id] === undefined) {
                setResumosTemp(prev => ({ ...prev, [s.id]: s.resumo || '' }));
              }
              if (questoesTemp[s.id] === undefined) {
                setQuestoesTemp(prev => ({ ...prev, [s.id]: s.questoes_resolvidas || 0 }));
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

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando seu plano de estudos...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <h1>Cronograma de Estudos</h1>
        <p>Acompanhe suas matérias e não perca prazos</p>
      </div>

      {!editalAtivo ? (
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
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div className="flex items-center gap-sm text-primary mb-xs">
                    <Calendar size={18} />
                    <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>Agenda do Dia</span>
                  </div>
                  {editalAtivo?.topicos && editalAtivo.topicos.length > 0 && (
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ gap: '4px', fontSize: '0.78rem' }}
                      onClick={() => { setShowAddSessao(true); setAddSessaoTopico(editalAtivo?.topicos?.[0]?.id ?? ''); }}
                    >
                      <Plus size={13} />
                      Matéria
                    </button>
                  )}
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

                {/* Form inline para nova sessão */}
                {showAddSessao && (
                  <div style={{
                    padding: 'var(--spacing-md)',
                    background: 'rgba(99,102,241,0.06)',
                    border: '1px dashed rgba(99,102,241,0.35)',
                    borderRadius: 'var(--radius-sm)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '8px',
                    marginBottom: '8px',
                  }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-accent-primary-light)' }}>Nova sessão — {new Date(selectedDateStr + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })}</span>
                    <select
                      className="form-select"
                      style={{ fontSize: '0.85rem' }}
                      value={addSessaoTopico}
                      onChange={(e) => setAddSessaoTopico(e.target.value)}
                    >
                      {(editalAtivo?.topicos || []).map((t) => (
                        <option key={t.id} value={t.id}>[{t.disciplina}] {t.assunto}</option>
                      ))}
                    </select>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)', whiteSpace: 'nowrap' }}>Duração (min):</span>
                      <input
                        type="number"
                        className="form-input"
                        style={{ width: '75px', padding: '3px 6px', fontSize: '0.82rem', height: 'auto' }}
                        min="15" step="15"
                        value={addSessaoDuracao}
                        onChange={(e) => setAddSessaoDuracao(parseInt(e.target.value) || 60)}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => setShowAddSessao(false)}>Cancelar</button>
                      <button className="btn btn-primary btn-sm" onClick={handleAddSessao} disabled={savingAddSessao}>
                        {savingAddSessao ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <><Plus size={13} /> Adicionar</>}
                      </button>
                    </div>
                  </div>
                )}

                {/* Sessões de Estudo */}
                {(!sessoesPorData[selectedDateStr] || sessoesPorData[selectedDateStr].length === 0) ? (
                  <div className="empty-day-state">
                    <p>Nenhuma sessão de estudos planejada para este dia.</p>
                    <span className="text-muted">Use o botão "+ Matéria" para adicionar uma.</span>
                  </div>
                ) : (
                  sessoesPorData[selectedDateStr].map((sessao) => (
                    <div key={sessao.id} className={`study-task-card animate-slide-in ${sessao.concluida ? 'completed' : ''}`} style={{ display: 'flex', flexDirection: 'column' }}>
                      <div className="task-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                        <button
                          className="task-checkbox-btn"
                          onClick={() => handleToggleSessao(sessao)}
                          disabled={loadingSessao === sessao.id}
                          style={{ marginTop: '2px' }}
                        >
                          {sessao.concluida ? (
                            <CheckCircle2 size={22} color="#10b981" />
                          ) : (
                            <Circle size={22} color="var(--color-text-muted)" />
                          )}
                        </button>
                        
                        {editingSessaoTopicId[sessao.id] ? (
                          <select
                            className="form-select"
                            style={{ fontSize: '0.85rem', flex: 1, padding: '4px 8px' }}
                            value={sessao.topico}
                            onChange={(e) => handleChangeSessaoTopic(sessao.id, e.target.value)}
                            onBlur={() => {
                              // Pequeno timeout para dar tempo de disparar o click antes de ocultar
                              setTimeout(() => {
                                setEditingSessaoTopicId(prev => ({ ...prev, [sessao.id]: false }));
                              }, 200);
                            }}
                            autoFocus
                          >
                            {(editalAtivo?.topicos || []).map((t) => (
                              <option key={t.id} value={t.id}>
                                [{t.disciplina}] {t.assunto}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <span className="task-discipline">{sessao.topico_disciplina || 'Disciplina'}</span>
                            <h4 className="task-title" style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                              {sessao.topico_nome}
                              <button
                                title="Alterar matéria/tópico desta sessão"
                                className="btn btn-ghost btn-sm"
                                style={{ padding: '2px', minWidth: 'unset', opacity: 0.5 }}
                                onClick={() => setEditingSessaoTopicId(prev => ({ ...prev, [sessao.id]: true }))}
                              >
                                <Edit2 size={12} />
                              </button>
                            </h4>
                          </div>
                        )}

                        {confirmDeleteId === sessao.id ? (
                          <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ padding: '2px 8px', fontSize: '0.72rem', backgroundColor: '#ef4444', borderColor: '#ef4444' }}
                              onClick={() => {
                                handleDeleteSessao(sessao.id);
                                setConfirmDeleteId(null);
                              }}
                            >
                              Sim
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '2px 8px', fontSize: '0.72rem' }}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            title="Remover sessão de estudos"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '4px', minWidth: 'unset', color: '#ef4444', opacity: 0.7 }}
                            onClick={() => setConfirmDeleteId(sessao.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>

                      <div className="task-meta" style={{ marginTop: '4px' }}>
                        <div className="task-meta-item">
                          <Clock size={13} />
                          <span>{sessao.duracao_minutos} min</span>
                        </div>
                      </div>

                      {/* Quantidade de Questões Resolvidas */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: 'var(--spacing-sm)' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>Questões Resolvidas:</span>
                        <input
                          type="number"
                          className="form-input"
                          style={{ width: '65px', padding: '2px 6px', fontSize: '0.8rem', height: 'auto', textAlign: 'center' }}
                          min="0"
                          value={questoesTemp[sessao.id] ?? 0}
                          onChange={(e) => setQuestoesTemp({ ...questoesTemp, [sessao.id]: parseInt(e.target.value) || 0 })}
                        />
                      </div>

                      {/* Resumo da Matéria */}
                      <div className="task-notes-container" style={{ marginTop: 'var(--spacing-sm)' }}>
                        <div className="flex items-center gap-xs mb-xs">
                          <Sparkles size={12} className="text-muted" />
                          <span className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 500 }}>Resumo da Matéria</span>
                        </div>
                        <textarea
                          className="task-notes-textarea"
                          style={{ minHeight: '65px', fontSize: '0.8rem' }}
                          placeholder="Escreva um resumo estruturado dos pontos principais..."
                          value={resumosTemp[sessao.id] ?? ''}
                          onChange={(e) => setResumosTemp({ ...resumosTemp, [sessao.id]: e.target.value })}
                        />
                      </div>

                      {/* Caixa de Anotações */}
                      <div className="task-notes-container" style={{ marginTop: 'var(--spacing-xs)' }}>
                        <div className="flex items-center gap-xs mb-xs">
                          <MessageSquare size={12} className="text-muted" />
                          <span className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 500 }}>Anotações / Dúvidas Rápidas</span>
                        </div>
                        <textarea
                          className="task-notes-textarea"
                          style={{ minHeight: '55px', fontSize: '0.8rem' }}
                          placeholder="Digite fórmulas, dúvidas ou anotações rápidas..."
                          value={anotacoesTemp[sessao.id] ?? ''}
                          onChange={(e) => setAnotacoesTemp({ ...anotacoesTemp, [sessao.id]: e.target.value })}
                        />
                      </div>

                      <button
                        className="btn btn-primary btn-sm"
                        style={{ alignSelf: 'flex-end', marginTop: '8px', fontSize: '0.75rem', padding: '4px 12px' }}
                        onClick={() => handleSaveSessaoDetalhes(sessao.id)}
                      >
                        Salvar Alterações
                      </button>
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
