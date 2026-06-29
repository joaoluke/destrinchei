import { useState, useEffect } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Award,
  BookMarked,
  CheckCircle,
  RotateCcw,
  Sparkles,
  Plus,
  X,
  Edit3,
  Trash2,
  Save,
} from 'lucide-react';
import type { Edital, Topico } from '../types';
import api from '../services/api';
import { useNavigate } from 'react-router-dom';
import { useEdital } from '../context/EditalContext';

export default function TopicosPage() {
  const { editalAtivo, editais } = useEdital();
  const selectedEditalId = editalAtivo?.id ?? '';

  const [editalDetail, setEditalDetail] = useState<Edital | null>(null);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [generatingForId, setGeneratingForId] = useState<string | null>(null);
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(null);

  const [showAddModal, setShowAddModal] = useState(false);
  const [submittingTopic, setSubmittingTopic] = useState(false);
  const [newTopic, setNewTopic] = useState({
    disciplina: '',
    assunto: '',
    detalhes: '',
    prioridade: 'media',
    peso: '1.0',
  });

  // Edit / Delete states
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editTopicData, setEditTopicData] = useState<{ disciplina: string; assunto: string; detalhes: string; prioridade: string; peso: string }>({ disciplina: '', assunto: '', detalhes: '', prioridade: 'media', peso: '1.0' });
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteTopicId, setConfirmDeleteTopicId] = useState<string | null>(null);

  // Edit Disciplina state
  const [editingDisciplinaName, setEditingDisciplinaName] = useState<string | null>(null);
  const [editDisciplinaNewName, setEditDisciplinaNewName] = useState<string>('');
  const [savingDisciplina, setSavingDisciplina] = useState(false);

  // Add Detalhe inline state
  const [newDetalheTopicId, setNewDetalheTopicId] = useState<string | null>(null);
  const [newDetalheText, setNewDetalheText] = useState<string>('');
  const [savingNewDetalhe, setSavingNewDetalhe] = useState<boolean>(false);

  const navigate = useNavigate();

  useEffect(() => {
    if (selectedEditalId) {
      loadEditalDetail(selectedEditalId);
    } else {
      setEditalDetail(null);
      setLoading(false);
    }
  }, [selectedEditalId]);

  const loadEditalDetail = async (id: string) => {
    setLoading(true);
    try {
      const { data } = await api.get(`/editais/${id}/`);
      setEditalDetail(data);
    } catch (err) {
      console.error('Erro ao carregar tópicos do edital:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEstudado = async (topico: Topico) => {
    setUpdatingId(topico.id);
    try {
      const novoEstudado = !topico.estudado;
      const novaPorcentagem = novoEstudado ? 100 : 0;
      
      await api.patch(`/topicos/${topico.id}/`, {
        estudado: novoEstudado,
        porcentagem_concluida: novaPorcentagem,
      });

      // Atualizar localmente
      if (editalDetail && editalDetail.topicos) {
        const updatedTopicos = editalDetail.topicos.map((t) =>
          t.id === topico.id ? { ...t, estudado: novoEstudado, porcentagem_concluida: novaPorcentagem } : t
        );
        setEditalDetail({ ...editalDetail, topicos: updatedTopicos });
      }
    } catch (err) {
      console.error('Erro ao atualizar tópico:', err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdatePorcentagem = async (topico: Topico, val: number) => {
    try {
      const isConcluido = val >= 100;
      await api.patch(`/topicos/${topico.id}/`, {
        porcentagem_concluida: val,
        estudado: isConcluido,
      });

      if (editalDetail && editalDetail.topicos) {
        const updatedTopicos = editalDetail.topicos.map((t) =>
          t.id === topico.id ? { ...t, porcentagem_concluida: val, estudado: isConcluido } : t
        );
        setEditalDetail({ ...editalDetail, topicos: updatedTopicos });
      }
    } catch (err) {
      console.error('Erro ao atualizar porcentagem do tópico:', err);
    }
  };

  const handleToggleDetalhe = async (topico: Topico, detalhe: string) => {
    try {
      const atuais = topico.detalhes_concluidos || [];
      const isConcluido = atuais.includes(detalhe);
      const novosDetalhes = isConcluido
        ? atuais.filter(d => d !== detalhe)
        : [...atuais, detalhe];
        
      await api.patch(`/topicos/${topico.id}/`, {
        detalhes_concluidos: novosDetalhes
      });

      if (editalDetail && editalDetail.topicos) {
        const updatedTopicos = editalDetail.topicos.map((t) =>
          t.id === topico.id ? { ...t, detalhes_concluidos: novosDetalhes } : t
        );
        setEditalDetail({ ...editalDetail, topicos: updatedTopicos });
      }
    } catch (err) {
      console.error('Erro ao atualizar detalhe do tópico:', err);
    }
  };

  const handleAddDetalhe = async (topico: Topico) => {
    if (!newDetalheText.trim()) {
      setNewDetalheTopicId(null);
      return;
    }
    
    setSavingNewDetalhe(true);
    try {
      const addedText = newDetalheText.trim();
      const newDetalhesStr = topico.detalhes ? `${topico.detalhes}\n${addedText}` : addedText;
      
      await api.patch(`/topicos/${topico.id}/`, {
        detalhes: newDetalhesStr
      });

      if (editalDetail && editalDetail.topicos) {
        const updatedTopicos = editalDetail.topicos.map((t) =>
          t.id === topico.id ? { ...t, detalhes: newDetalhesStr } : t
        );
        setEditalDetail({ ...editalDetail, topicos: updatedTopicos });
      }
      setNewDetalheText('');
      setNewDetalheTopicId(null);
    } catch (err) {
      console.error('Erro ao adicionar assunto:', err);
    } finally {
      setSavingNewDetalhe(false);
    }
  };

  const handleGerarQuestoes = async (topico: Topico) => {
    setGeneratingForId(topico.id);
    try {
      const savedConfig = localStorage.getItem('destrinchei_config');
      let aiConfig = {};
      if (savedConfig) {
        try {
          aiConfig = JSON.parse(savedConfig);
        } catch (e) {
          console.error('Erro no parser da config local:', e);
        }
      }

      await api.post(`/editais/${selectedEditalId}/gerar-questoes/`, {
        topico_id: topico.id,
        quantidade: 5,
        tipo: 'multipla_escolha',
        ...aiConfig,
      });

      navigate('/questoes', { state: { selectedTopicoId: topico.id } });
    } catch (err) {
      console.error('Erro ao gerar questões para o tópico:', err);
      alert('Erro ao gerar questões. Tente novamente mais tarde.');
    } finally {
      setGeneratingForId(null);
    }
  };

  const handleAddTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEditalId) return;

    setSubmittingTopic(true);
    try {
      await api.post('/topicos/', {
        edital: selectedEditalId,
        disciplina: newTopic.disciplina.trim(),
        assunto: newTopic.assunto.trim(),
        detalhes: newTopic.detalhes.trim(),
        prioridade: newTopic.prioridade,
        peso: parseFloat(newTopic.peso) || 1.0,
        porcentagem_concluida: 0.0,
        estudado: false,
      });

      setNewTopic({ disciplina: '', assunto: '', detalhes: '', prioridade: 'media', peso: '1.0' });
      setShowAddModal(false);
      loadEditalDetail(selectedEditalId);
    } catch (err) {
      console.error('Erro ao criar tópico manualmente:', err);
      alert('Não foi possível salvar o tópico. Verifique os campos.');
    } finally {
      setSubmittingTopic(false);
    }
  };

  const handleStartEditTopic = (topico: Topico) => {
    setEditingTopicId(topico.id);
    setEditTopicData({
      disciplina: topico.disciplina,
      assunto: topico.assunto,
      detalhes: topico.detalhes || '',
      prioridade: topico.prioridade,
      peso: String(topico.peso),
    });
    setExpandedTopicId(topico.id);
  };

  const handleSaveEditTopic = async () => {
    if (!editingTopicId) return;
    setSavingEdit(true);
    try {
      await api.patch(`/topicos/${editingTopicId}/`, {
        disciplina: editTopicData.disciplina.trim(),
        assunto: editTopicData.assunto.trim(),
        detalhes: editTopicData.detalhes.trim(),
        prioridade: editTopicData.prioridade,
        peso: parseFloat(editTopicData.peso) || 1.0,
      });
      setEditingTopicId(null);
      if (selectedEditalId) loadEditalDetail(selectedEditalId);
    } catch (err) {
      console.error('Erro ao editar tópico:', err);
      alert('Erro ao salvar as alterações do tópico.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSaveEditDisciplina = async (topicos: Topico[]) => {
    if (!editingDisciplinaName || !editDisciplinaNewName.trim() || editingDisciplinaName === editDisciplinaNewName.trim()) {
      setEditingDisciplinaName(null);
      return;
    }
    
    setSavingDisciplina(true);
    try {
      const newName = editDisciplinaNewName.trim();
      // Otimização: atualizar todos os tópicos que pertencem a esta disciplina
      await Promise.all(topicos.map(t => api.patch(`/topicos/${t.id}/`, { disciplina: newName })));
      setEditingDisciplinaName(null);
      if (selectedEditalId) loadEditalDetail(selectedEditalId);
    } catch (err) {
      console.error('Erro ao editar disciplina:', err);
      alert('Erro ao salvar as alterações da disciplina.');
    } finally {
      setSavingDisciplina(false);
    }
  };

  const handleDeleteTopic = async (topicoId: string) => {
    try {
      await api.delete(`/topicos/${topicoId}/`);
      setConfirmDeleteTopicId(null);
      if (selectedEditalId) loadEditalDetail(selectedEditalId);
    } catch (err) {
      console.error('Erro ao excluir tópico:', err);
      alert('Erro ao excluir o tópico.');
    }
  };

  // Agrupar tópicos por disciplina
  const topicosAgrupados: Record<string, Topico[]> = {};
  const disciplinasExistentes: string[] = [];

  if (editalDetail && editalDetail.topicos) {
    editalDetail.topicos.forEach((topico) => {
      const disc = topico.disciplina || 'Geral';
      if (!topicosAgrupados[disc]) {
        topicosAgrupados[disc] = [];
      }
      topicosAgrupados[disc].push(topico);

      if (topico.disciplina && !disciplinasExistentes.includes(topico.disciplina)) {
        disciplinasExistentes.push(topico.disciplina);
      }
    });
  }

  // Estatísticas Rápidas de Tópicos
  const totalTopicos = editalDetail?.topicos?.length || 0;
  const topicosEstudados = editalDetail?.topicos?.filter((t) => t.estudado).length || 0;
  const progressoMedio = totalTopicos > 0 
    ? Math.round((editalDetail?.topicos?.reduce((acc, curr) => acc + curr.porcentagem_concluida, 0) || 0) / totalTopicos)
    : 0;

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando seus tópicos de estudo...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 'var(--spacing-md)' }}>
        <div>
          <h1>Tópicos de Estudo</h1>
          <p>Organize suas metas disciplina por disciplina</p>
        </div>
        {selectedEditalId && (
          <button
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={16} />
            <span>Adicionar Tópico</span>
          </button>
        )}
      </div>

      {editais.length === 0 ? (
        <div className="glass-card hero-section" style={{ padding: '3.5rem 2rem' }}>
          <div className="hero-content">
            <div className="hero-icon">
              <BookOpen size={36} color="white" />
            </div>
            <h2 className="hero-title">Seus Tópicos em um Clique</h2>
            <p className="hero-subtitle">
              Nenhum edital cadastrado no sistema. Vá até a seção "Meus Editais"
              para enviar o PDF do seu concurso e extrair o conteúdo programático automaticamente!
            </p>
          </div>
        </div>
      ) : totalTopicos === 0 ? (
        <div className="glass-card hero-section" style={{ padding: '3.5rem 2rem' }}>
          <div className="hero-content">
            <div className="hero-icon">
              <Sparkles size={36} color="white" />
            </div>
            <h2 className="hero-title">Monte seu plano ou adicione manualmente</h2>
            <p className="hero-subtitle" style={{ marginBottom: '1.5rem' }}>
              Este edital ainda não tem tópicos. Você pode processá-lo com a IA na página de editais,
              ou começar a cadastrar seus tópicos de estudo manualmente agora mesmo!
            </p>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={18} />
              Cadastrar Primeiro Tópico
            </button>
          </div>
        </div>
      ) : (
        <div>
          {/* Stats Summary */}
          <div className="stats-grid" style={{ marginBottom: 'var(--spacing-lg)' }}>
            <div className="stat-card">
              <div className="stat-header">
                <span className="stat-title">Progresso Médio</span>
                <div className="stat-icon" style={{ backgroundColor: 'rgba(99,102,241,0.1)' }}>
                  <Award size={18} color="var(--color-accent-primary)" />
                </div>
              </div>
              <div className="stat-value">{progressoMedio}%</div>
              <div className="progress-bar" style={{ marginTop: '8px', height: '6px' }}>
                <div className="progress-bar-fill" style={{ width: `${progressoMedio}%` }} />
              </div>
            </div>

            <div className="stat-card">
              <div className="stat-header">
                <span className="stat-title">Tópicos Concluídos</span>
                <div className="stat-icon" style={{ backgroundColor: 'rgba(16,185,129,0.1)' }}>
                  <BookMarked size={18} color="#10b981" />
                </div>
              </div>
              <div className="stat-value">{topicosEstudados} <span style={{ fontSize: '0.9rem', color: 'var(--color-text-muted)' }}>/ {totalTopicos}</span></div>
              <p className="stat-desc">Tópicos marcados como estudados</p>
            </div>
          </div>

          {/* Disciplinas e Tópicos */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
            {Object.entries(topicosAgrupados).map(([disciplina, topicos]) => {
              const concluidosDisc = topicos.filter(t => t.estudado).length;
              const progressoDisc = Math.round(
                topicos.reduce((acc, t) => acc + t.porcentagem_concluida, 0) / topicos.length
              );

              return (
                <div key={disciplina} className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
                  {/* Disciplina Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)', borderBottom: '1px solid var(--color-border)', paddingBottom: 'var(--spacing-sm)' }}>
                    <div>
                      {editingDisciplinaName === disciplina ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <input 
                            type="text" 
                            className="form-input" 
                            style={{ fontSize: '1.1rem', fontWeight: 800, padding: '2px 8px', height: 'auto' }}
                            value={editDisciplinaNewName}
                            onChange={(e) => setEditDisciplinaNewName(e.target.value)}
                            autoFocus
                          />
                          <button className="btn btn-ghost btn-sm" style={{ padding: '4px' }} onClick={() => setEditingDisciplinaName(null)}>
                            <X size={16} />
                          </button>
                          <button className="btn btn-primary btn-sm" style={{ padding: '4px 8px' }} onClick={() => handleSaveEditDisciplina(topicos)} disabled={savingDisciplina}>
                            {savingDisciplina ? <div className="spinner" style={{ width: '14px', height: '14px' }} /> : <Save size={14} />}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                          <h3 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{disciplina}</h3>
                          <button 
                            className="btn btn-ghost btn-sm" 
                            style={{ opacity: 0.5, padding: '2px' }}
                            onClick={() => {
                              setEditingDisciplinaName(disciplina);
                              setEditDisciplinaNewName(disciplina);
                            }}
                            title="Editar nome da disciplina"
                          >
                            <Edit3 size={14} />
                          </button>
                        </div>
                      )}
                      <span className="text-muted" style={{ fontSize: '0.8rem' }}>
                        {concluidosDisc} de {topicos.length} tópicos concluídos
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span style={{ fontWeight: 800, color: 'var(--color-accent-primary-light)' }}>{progressoDisc}%</span>
                      <div className="progress-bar" style={{ width: '100px', height: '4px', marginTop: '4px' }}>
                        <div className="progress-bar-fill" style={{ width: `${progressoDisc}%` }} />
                      </div>
                    </div>
                  </div>

                  {/* Listagem de Tópicos */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
                    {topicos.map((topico) => {
                      const isExpanded = expandedTopicId === topico.id;

                      return (
                        <div
                          key={topico.id}
                          className="study-task-card"
                          style={{
                            margin: 0,
                            padding: 'var(--spacing-md)',
                            borderLeftColor: topico.estudado ? '#10b981' : 'var(--color-accent-primary)',
                            opacity: topico.estudado ? 0.85 : 1,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--spacing-md)' }}>
                            <div style={{ display: 'flex', gap: 'var(--spacing-md)', alignItems: 'flex-start', flex: 1 }}>
                              <button
                                className="task-checkbox-btn"
                                onClick={() => handleToggleEstudado(topico)}
                                disabled={updatingId === topico.id}
                              >
                                <CheckCircle
                                  size={22}
                                  color={topico.estudado ? '#10b981' : 'var(--color-text-muted)'}
                                  fill={topico.estudado ? 'rgba(16,185,129,0.1)' : 'transparent'}
                                />
                              </button>

                              <div style={{ flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)', flexWrap: 'wrap', marginBottom: '4px' }}>
                                  <span className={`badge badge-${topico.prioridade}`}>{topico.prioridade}</span>
                                  <span className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 600 }}>Peso: {topico.peso}</span>
                                </div>
                                <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                                  {topico.assunto}
                                </h4>
                              </div>
                            </div>

                            {/* Botões de Ações rápidas */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)', flexShrink: 0 }}>
                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => setExpandedTopicId(isExpanded ? null : topico.id)}
                                title="Ver detalhes"
                              >
                                {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                              </button>

                              <button
                                className="btn btn-ghost btn-sm"
                                onClick={() => handleStartEditTopic(topico)}
                                title="Editar tópico"
                                style={{ opacity: 0.7 }}
                              >
                                <Edit3 size={14} />
                              </button>

                              {confirmDeleteTopicId === topico.id ? (
                                <div style={{ display: 'flex', gap: '4px' }}>
                                  <button
                                    className="btn btn-primary btn-sm"
                                    style={{ padding: '2px 7px', fontSize: '0.72rem', backgroundColor: '#ef4444', borderColor: '#ef4444' }}
                                    onClick={() => handleDeleteTopic(topico.id)}
                                  >
                                    Sim
                                  </button>
                                  <button
                                    className="btn btn-secondary btn-sm"
                                    style={{ padding: '2px 7px', fontSize: '0.72rem' }}
                                    onClick={() => setConfirmDeleteTopicId(null)}
                                  >
                                    Não
                                  </button>
                                </div>
                              ) : (
                                <button
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => setConfirmDeleteTopicId(topico.id)}
                                  title="Excluir tópico"
                                  style={{ opacity: 0.6, color: '#ef4444' }}
                                >
                                  <Trash2 size={14} />
                                </button>
                              )}

                              <button
                                className="btn btn-primary btn-sm"
                                style={{ padding: '0.35rem 0.8rem', fontSize: '0.75rem' }}
                                onClick={() => handleGerarQuestoes(topico)}
                                disabled={generatingForId === topico.id}
                              >
                                {generatingForId === topico.id ? (
                                  <div className="spinner" style={{ width: '12px', height: '12px' }} />
                                ) : (
                                  <>
                                    <Sparkles size={12} />
                                    <span>Gerar Questões</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>

                          {/* Seção Expandida: editável se editingTopicId === topico.id, caso contrário apenas detalhes */}
                          {isExpanded && (
                            editingTopicId === topico.id ? (
                              <div className="animate-slide-in" style={{ marginTop: 'var(--spacing-md)', padding: 'var(--spacing-md)', background: 'rgba(99,102,241,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(99,102,241,0.25)', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Disciplina:</label>
                                    <input type="text" className="form-input" style={{ fontSize: '0.83rem', padding: '4px 8px' }}
                                      value={editTopicData.disciplina}
                                      onChange={(e) => setEditTopicData(prev => ({ ...prev, disciplina: e.target.value }))}
                                    />
                                  </div>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Assunto:</label>
                                    <input type="text" className="form-input" style={{ fontSize: '0.83rem', padding: '4px 8px' }}
                                      value={editTopicData.assunto}
                                      onChange={(e) => setEditTopicData(prev => ({ ...prev, assunto: e.target.value }))}
                                    />
                                  </div>
                                </div>
                                <div className="form-group" style={{ margin: 0 }}>
                                  <label className="form-label" style={{ fontSize: '0.75rem' }}>Detalhes:</label>
                                  <textarea className="form-textarea" style={{ fontSize: '0.83rem', minHeight: '60px', padding: '4px 8px' }}
                                    value={editTopicData.detalhes}
                                    onChange={(e) => setEditTopicData(prev => ({ ...prev, detalhes: e.target.value }))}
                                  />
                                </div>
                                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Prioridade:</label>
                                    <select className="form-select" style={{ fontSize: '0.83rem', padding: '4px 8px' }}
                                      value={editTopicData.prioridade}
                                      onChange={(e) => setEditTopicData(prev => ({ ...prev, prioridade: e.target.value }))}
                                    >
                                      <option value="alta">Alta</option>
                                      <option value="media">Média</option>
                                      <option value="baixa">Baixa</option>
                                    </select>
                                  </div>
                                  <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Peso:</label>
                                    <input type="number" className="form-input" style={{ fontSize: '0.83rem', padding: '4px 8px' }}
                                      step="0.1" min="0.1" max="10"
                                      value={editTopicData.peso}
                                      onChange={(e) => setEditTopicData(prev => ({ ...prev, peso: e.target.value }))}
                                    />
                                  </div>
                                </div>
                                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                                  <button className="btn btn-secondary btn-sm" onClick={() => setEditingTopicId(null)}>Cancelar</button>
                                  <button className="btn btn-primary btn-sm" onClick={handleSaveEditTopic} disabled={savingEdit}>
                                    {savingEdit ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <><Save size={13} /> Salvar</>}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="animate-slide-in" style={{ marginTop: 'var(--spacing-md)', padding: 'var(--spacing-md)', background: 'rgba(0,0,0,0.15)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)' }}>
                                <strong style={{ fontSize: '0.8rem', display: 'block', marginBottom: '8px', color: 'var(--color-text-secondary)' }}>
                                  Assuntos do Tópico:
                                </strong>
                                {(() => {
                                  const detalhesList = topico.detalhes 
                                    ? topico.detalhes.split(/[,;\n]/).map(d => d.trim()).filter(d => d) 
                                    : [];
                                  
                                  return (
                                    <>
                                      {detalhesList.length > 0 ? (
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                          {detalhesList.map((detalhe, idx) => {
                                            const isChecked = (topico.detalhes_concluidos || []).includes(detalhe);
                                            return (
                                              <label key={idx} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', opacity: isChecked ? 0.6 : 1, transition: 'all 0.2s' }}>
                                                <input 
                                                  type="checkbox" 
                                                  checked={isChecked}
                                                  onChange={() => handleToggleDetalhe(topico, detalhe)}
                                                  style={{ marginTop: '3px', accentColor: 'var(--color-accent-primary)' }}
                                                />
                                                <span style={{ fontSize: '0.88rem', textDecoration: isChecked ? 'line-through' : 'none', color: 'var(--color-text-primary)' }}>
                                                  {detalhe}
                                                </span>
                                              </label>
                                            );
                                          })}
                                        </div>
                                      ) : (
                                        <p className="text-muted" style={{ fontSize: '0.85rem', lineHeight: 1.5 }}>
                                          Sem assuntos detalhados disponíveis para este tópico.
                                        </p>
                                      )}

                                      {/* Add new checkbox inline form */}
                                      {newDetalheTopicId === topico.id ? (
                                        <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                                          <input
                                            type="text"
                                            className="form-input"
                                            style={{ fontSize: '0.85rem', padding: '4px 8px', height: 'auto', flex: 1 }}
                                            placeholder="Novo assunto..."
                                            value={newDetalheText}
                                            onChange={(e) => setNewDetalheText(e.target.value)}
                                            autoFocus
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') handleAddDetalhe(topico);
                                              if (e.key === 'Escape') setNewDetalheTopicId(null);
                                            }}
                                          />
                                          <button className="btn btn-primary btn-sm" onClick={() => handleAddDetalhe(topico)} disabled={savingNewDetalhe}>
                                            {savingNewDetalhe ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <Plus size={14} />}
                                          </button>
                                          <button className="btn btn-ghost btn-sm" onClick={() => setNewDetalheTopicId(null)}>
                                            <X size={14} />
                                          </button>
                                        </div>
                                      ) : (
                                        <button 
                                          className="btn btn-ghost btn-sm" 
                                          style={{ marginTop: '12px', padding: '4px 8px', fontSize: '0.8rem', color: 'var(--color-accent-primary-light)' }}
                                          onClick={() => { setNewDetalheTopicId(topico.id); setNewDetalheText(''); }}
                                        >
                                          <Plus size={14} style={{ marginRight: '4px' }} /> Adicionar novo assunto
                                        </button>
                                      )}
                                    </>
                                  );
                                })()}

                                {/* Barra de progresso slider */}
                                <div style={{ marginTop: 'var(--spacing-md)', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: 'var(--spacing-sm)' }}>
                                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                                    <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>Avanço de Estudo neste Tópico:</span>
                                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--color-accent-primary-light)' }}>
                                      {topico.porcentagem_concluida}%
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
                                    <input
                                      type="range"
                                      min="0"
                                      max="100"
                                      step="10"
                                      value={topico.porcentagem_concluida}
                                      style={{ flex: 1, accentColor: 'var(--color-accent-primary)' }}
                                      onChange={(e) => handleUpdatePorcentagem(topico, parseInt(e.target.value))}
                                    />
                                    <div style={{ display: 'flex', gap: '4px' }}>
                                      <button
                                        className="btn btn-ghost btn-sm"
                                        style={{ padding: '2px 6px', fontSize: '0.7rem' }}
                                        onClick={() => handleUpdatePorcentagem(topico, 0)}
                                      >
                                        <RotateCcw size={10} style={{ marginRight: '2px' }} /> Zerar
                                      </button>
                                      <button
                                        className="btn btn-secondary btn-sm"
                                        style={{ padding: '2px 8px', fontSize: '0.7rem', color: '#10b981' }}
                                        onClick={() => handleUpdatePorcentagem(topico, 100)}
                                      >
                                        Concluir
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Modal para Adicionar Tópico Manualmente */}
      {showAddModal && (
        <div className="modal-overlay">
          <div className="modal glass-card" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h2 style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Plus size={20} color="var(--color-accent-primary-light)" />
                Novo Tópico de Estudo
              </h2>
              <button className="btn-ghost" onClick={() => setShowAddModal(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddTopicSubmit}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
                
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Disciplina / Matéria:</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: Direito Constitucional, Informática..."
                    value={newTopic.disciplina}
                    onChange={(e) => setNewTopic({ ...newTopic, disciplina: e.target.value })}
                    required
                    list="disciplinas-list"
                  />
                  <datalist id="disciplinas-list">
                    {disciplinasExistentes.map((disc) => (
                      <option key={disc} value={disc} />
                    ))}
                  </datalist>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Assunto / Conteúdo:</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Ex: Direitos e Garantias Fundamentais"
                    value={newTopic.assunto}
                    onChange={(e) => setNewTopic({ ...newTopic, assunto: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Detalhes adicionais (opcional):</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Ex: Artigo 5º da CF/88, direitos e deveres individuais e coletivos..."
                    value={newTopic.detalhes}
                    onChange={(e) => setNewTopic({ ...newTopic, detalhes: e.target.value })}
                    style={{ minHeight: '80px' }}
                  />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 'var(--spacing-md)' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Prioridade:</label>
                    <select
                      className="form-select"
                      value={newTopic.prioridade}
                      onChange={(e) => setNewTopic({ ...newTopic, prioridade: e.target.value })}
                    >
                      <option value="alta">Alta</option>
                      <option value="media">Média</option>
                      <option value="baixa">Baixa</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ margin: 0 }}>
                    <label className="form-label">Peso / Importância:</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      max="10.0"
                      className="form-input"
                      value={newTopic.peso}
                      onChange={(e) => setNewTopic({ ...newTopic, peso: e.target.value })}
                      required
                    />
                  </div>
                </div>

              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingTopic}
                >
                  {submittingTopic ? (
                    <div className="spinner" style={{ width: '16px', height: '16px' }} />
                  ) : (
                    <span>Adicionar Tópico</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
