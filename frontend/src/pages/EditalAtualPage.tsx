import { useState } from 'react';
import {
  BookMarked,
  Calendar,
  Building2,
  Layers,
  Edit3,
  Check,
  X,
  FileText,
  Target,
  AlertTriangle,
  ChevronRight,
  Sparkles,
  Clock,
  Trash2,
  Plus,
} from 'lucide-react';
import { useEdital } from '../context/EditalContext';
import api from '../services/api';

export default function EditalAtualPage() {
  const { editalAtivo, setEditalAtivo, refreshEdital, loading } = useEdital();

  // Campos editáveis
  const [editingField, setEditingField] = useState<string | null>(null);
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [savingField, setSavingField] = useState<string | null>(null);

  // Estados para Datas Importantes
  const [editingDateId, setEditingDateId] = useState<string | null>(null);
  const [dateEditValues, setDateEditValues] = useState({ descricao: '', data: '' });
  const [isAddingDate, setIsAddingDate] = useState(false);
  const [newDateValues, setNewDateValues] = useState({ descricao: '', data: '' });
  const [savingDate, setSavingDate] = useState(false);

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando dados do concurso...</span>
      </div>
    );
  }

  if (!editalAtivo) {
    return (
      <div>
        <div className="page-header">
          <h1>Edital Atual</h1>
          <p>Informações completas do concurso ativo</p>
        </div>
        <div className="glass-card hero-section">
          <div className="hero-content">
            <div className="hero-icon">
              <BookMarked size={36} color="white" />
            </div>
            <h2 className="hero-title">Nenhum Edital Selecionado</h2>
            <p className="hero-subtitle">
              Vá até "Meus Editais", envie um edital e selecione-o como ativo
              na barra lateral para ver todas as informações aqui.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const startEdit = (field: string, currentValue: string) => {
    setEditingField(field);
    setFieldValues((prev) => ({ ...prev, [field]: currentValue }));
  };

  const cancelEdit = () => setEditingField(null);

  const handleStartEditDate = (dateObj: any) => {
    setEditingDateId(dateObj.id);
    setDateEditValues({
      descricao: dateObj.descricao,
      data: dateObj.data || '',
    });
  };

  const handleCancelEditDate = () => {
    setEditingDateId(null);
  };

  const handleSaveDate = async (id: string) => {
    setSavingDate(true);
    try {
      await api.patch(`/datas-importantes/${id}/`, {
        descricao: dateEditValues.descricao,
        data: dateEditValues.data || null,
      });
      await refreshEdital();
      setEditingDateId(null);
    } catch (err) {
      console.error('Erro ao salvar data:', err);
      alert('Erro ao salvar data importante.');
    } finally {
      setSavingDate(false);
    }
  };

  const handleDeleteDate = async (id: string) => {
    if (!window.confirm('Tem certeza de que deseja excluir esta data importante?')) return;
    try {
      await api.delete(`/datas-importantes/${id}/`);
      await refreshEdital();
    } catch (err) {
      console.error('Erro ao excluir data:', err);
      alert('Erro ao excluir data importante.');
    }
  };

  const handleCreateDate = async () => {
    if (!newDateValues.descricao) {
      alert('A descrição é obrigatória.');
      return;
    }
    setSavingDate(true);
    try {
      await api.post('/datas-importantes/', {
        edital: editalAtivo.id,
        descricao: newDateValues.descricao,
        data: newDateValues.data || null,
        data_texto: '',
      });
      await refreshEdital();
      setIsAddingDate(false);
      setNewDateValues({ descricao: '', data: '' });
    } catch (err) {
      console.error('Erro ao criar data:', err);
      alert('Erro ao criar data importante.');
    } finally {
      setSavingDate(false);
    }
  };

  const saveField = async (field: string) => {
    setSavingField(field);
    try {
      const payload = { [field]: fieldValues[field] };
      const { data } = await api.patch(`/editais/${editalAtivo.id}/`, payload);
      setEditalAtivo(data);
      setEditingField(null);
    } catch (err) {
      console.error(`Erro ao salvar campo ${field}:`, err);
      alert('Não foi possível salvar. Tente novamente.');
    } finally {
      setSavingField(null);
    }
  };

  const handleResumoSave = async () => {
    setSavingField('resumo_ia');
    try {
      const { data } = await api.patch(`/editais/${editalAtivo.id}/`, {
        resumo_ia: fieldValues['resumo_ia'],
      });
      setEditalAtivo(data);
      setEditingField(null);
    } catch (err) {
      console.error('Erro ao salvar resumo:', err);
    } finally {
      setSavingField(null);
    }
  };

  const statusInfo: Record<string, { label: string; color: string }> = {
    pendente: { label: 'Aguardando Processamento', color: '#f59e0b' },
    processando: { label: 'Sendo Processado pela IA', color: '#06b6d4' },
    concluido: { label: 'Processado com Sucesso', color: '#10b981' },
    erro: { label: 'Erro no Processamento', color: '#ef4444' },
  };

  const info = statusInfo[editalAtivo.status] || statusInfo.pendente;

  // Calcular dias restantes para a prova
  const dataProva = editalAtivo.datas_importantes?.find((d) =>
    d.descricao.toLowerCase().includes('prova') || d.descricao.toLowerCase().includes('aplicação')
  );

  const diasRestantes = dataProva?.data
    ? Math.max(0, Math.ceil((new Date(dataProva.data).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  const EditableInlineField = ({
    field,
    value,
    label,
    icon: Icon,
  }: {
    field: string;
    value: string;
    label: string;
    icon: React.ElementType;
  }) => {
    const isEditing = editingField === field;
    return (
      <div style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 'var(--spacing-md)',
        padding: 'var(--spacing-md)',
        background: 'rgba(255,255,255,0.01)',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--color-border)',
      }}>
        <div style={{
          width: '36px', height: '36px', borderRadius: 'var(--radius-sm)',
          background: 'rgba(99,102,241,0.1)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', flexShrink: 0,
        }}>
          <Icon size={16} color="var(--color-accent-primary-light)" />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            {label}
          </div>
          {isEditing ? (
            <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
              <input
                type="text"
                className="form-input"
                style={{ padding: '4px 8px', fontSize: '0.9rem', height: 'auto' }}
                value={fieldValues[field] ?? value}
                autoFocus
                onChange={(e) => setFieldValues((prev) => ({ ...prev, [field]: e.target.value }))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveField(field);
                  if (e.key === 'Escape') cancelEdit();
                }}
              />
              <button className="btn btn-primary btn-sm" onClick={() => saveField(field)} disabled={savingField === field}>
                {savingField === field ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <Check size={14} />}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={cancelEdit}>
                <X size={14} />
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }} onClick={() => startEdit(field, value)}>
              <span style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--color-text-primary)' }}>
                {value || <span className="text-muted">Não informado — clique para editar</span>}
              </span>
              <Edit3 size={12} className="text-muted" style={{ flexShrink: 0, opacity: 0.5 }} />
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Cabeçalho da Página */}
      <div className="page-header" style={{ marginBottom: 'var(--spacing-lg)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 'var(--spacing-md)' }}>
          <div>
            <h1>{editalAtivo.titulo}</h1>
            <p style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{
                width: '8px', height: '8px', borderRadius: '50%',
                background: info.color, display: 'inline-block', flexShrink: 0,
              }} />
              {info.label}
            </p>
          </div>
          {diasRestantes !== null && (
            <div style={{
              background: diasRestantes < 30
                ? 'rgba(239,68,68,0.08)'
                : 'rgba(99,102,241,0.08)',
              border: `1px solid ${diasRestantes < 30 ? 'rgba(239,68,68,0.3)' : 'rgba(99,102,241,0.3)'}`,
              borderRadius: 'var(--radius-md)',
              padding: 'var(--spacing-md) var(--spacing-lg)',
              textAlign: 'center',
            }}>
              <div style={{ fontSize: '2rem', fontWeight: 900, letterSpacing: '-1px', color: diasRestantes < 30 ? '#fda4af' : 'var(--color-accent-primary-light)' }}>
                {diasRestantes}
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--color-text-muted)' }}>dias para a prova</div>
            </div>
          )}
        </div>
      </div>

      {/* Grid Principal */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--spacing-lg)' }}>
        
        {/* Coluna Esquerda: Dados Editáveis */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
          
          {/* Dados do Concurso */}
          <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 'var(--spacing-md)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target size={16} color="var(--color-accent-primary-light)" />
              Dados do Concurso
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)' }}>
              <EditableInlineField field="titulo" value={editalAtivo.titulo} label="Título do Edital" icon={FileText} />
              <EditableInlineField field="orgao" value={editalAtivo.orgao} label="Órgão / Instituição" icon={Building2} />
              <EditableInlineField field="banca" value={editalAtivo.banca} label="Banca Examinadora" icon={Layers} />
            </div>
          </div>

          {/* Resumo da IA */}
          <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={16} color="var(--color-accent-primary-light)" />
                Resumo da IA
              </h3>
              {editingField !== 'resumo_ia' && (
                <button
                  className="btn btn-ghost btn-sm"
                  onClick={() => startEdit('resumo_ia', editalAtivo.resumo_ia || '')}
                >
                  <Edit3 size={14} />
                  <span>Editar</span>
                </button>
              )}
            </div>

            {editingField === 'resumo_ia' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)' }}>
                <textarea
                  className="form-textarea"
                  style={{ minHeight: '120px' }}
                  value={fieldValues['resumo_ia'] ?? editalAtivo.resumo_ia ?? ''}
                  autoFocus
                  onChange={(e) => setFieldValues((prev) => ({ ...prev, resumo_ia: e.target.value }))}
                />
                <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                  <button className="btn btn-secondary btn-sm" onClick={cancelEdit}>Cancelar</button>
                  <button className="btn btn-primary btn-sm" onClick={handleResumoSave} disabled={savingField === 'resumo_ia'}>
                    {savingField === 'resumo_ia' ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <><Check size={14} /> Salvar</>}
                  </button>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '0.9rem', lineHeight: 1.7, color: 'var(--color-text-secondary)' }}>
                {editalAtivo.resumo_ia
                  ? editalAtivo.resumo_ia
                  : <span className="text-muted" style={{ fontStyle: 'italic' }}>
                      Nenhum resumo disponível. Processe o edital para a IA gerar um resumo automático, ou clique em "Editar" para redigir manualmente.
                    </span>
                }
              </p>
            )}
          </div>
        </div>

        {/* Coluna Direita: Datas e Estatísticas */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
          
          {/* Estatísticas de Progresso */}
          <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: 'var(--spacing-md)', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Target size={16} color="var(--color-accent-success)" />
              Meu Progresso
            </h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '0.82rem' }}>
                  <span className="text-muted">Tópicos Estudados</span>
                  <span style={{ fontWeight: 800 }}>
                    {editalAtivo.topicos?.filter((t) => t.estudado).length ?? 0} / {editalAtivo.total_topicos ?? editalAtivo.topicos?.length ?? 0}
                  </span>
                </div>
                <div className="progress-bar" style={{ height: '8px' }}>
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${editalAtivo.progresso ?? 0}%`,
                      background: 'linear-gradient(90deg, #10b981, #06b6d4)',
                    }}
                  />
                </div>
              </div>
              <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
                <div style={{ flex: 1, textAlign: 'center', padding: 'var(--spacing-md)', background: 'rgba(16,185,129,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(16,185,129,0.15)' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#10b981' }}>
                    {editalAtivo.total_topicos ?? editalAtivo.topicos?.length ?? 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Tópicos</div>
                </div>
                <div style={{ flex: 1, textAlign: 'center', padding: 'var(--spacing-md)', background: 'rgba(99,102,241,0.06)', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(99,102,241,0.15)' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--color-accent-primary-light)' }}>
                    {editalAtivo.total_datas ?? editalAtivo.datas_importantes?.length ?? 0}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--color-text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>Datas</div>
                </div>
              </div>
            </div>
          </div>

          {/* Datas Importantes */}
          <div className="glass-card" style={{ padding: 'var(--spacing-lg)', flex: 1 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Calendar size={16} color="var(--color-accent-secondary)" />
                Datas Importantes
              </h3>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => { setIsAddingDate(true); setNewDateValues({ descricao: '', data: '' }); }}
                style={{ gap: '4px' }}
              >
                <Plus size={14} />
                <span>Adicionar</span>
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>

              {/* Formulário de nova data */}
              {isAddingDate && (
                <div style={{
                  padding: 'var(--spacing-md)',
                  background: 'rgba(99,102,241,0.06)',
                  border: '1px dashed rgba(99,102,241,0.35)',
                  borderRadius: 'var(--radius-sm)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Descrição (ex: Aplicação da Prova Teórica)"
                    autoFocus
                    value={newDateValues.descricao}
                    onChange={(e) => setNewDateValues(prev => ({ ...prev, descricao: e.target.value }))}
                    style={{ fontSize: '0.85rem', padding: '6px 10px' }}
                  />
                  <input
                    type="date"
                    className="form-input"
                    value={newDateValues.data}
                    onChange={(e) => setNewDateValues(prev => ({ ...prev, data: e.target.value }))}
                    style={{ fontSize: '0.85rem', padding: '6px 10px' }}
                  />
                  <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setIsAddingDate(false)}>Cancelar</button>
                    <button className="btn btn-primary btn-sm" onClick={handleCreateDate} disabled={savingDate}>
                      {savingDate ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <><Check size={13} /> Salvar</>}
                    </button>
                  </div>
                </div>
              )}

              {!editalAtivo.datas_importantes || editalAtivo.datas_importantes.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)', color: 'var(--color-text-muted)' }}>
                  <Calendar size={28} style={{ margin: '0 auto 8px' }} />
                  <p style={{ fontSize: '0.85rem' }}>Nenhuma data cadastrada.<br />Processe o edital para extrair automaticamente.</p>
                </div>
              ) : (
                editalAtivo.datas_importantes
                  .slice()
                  .sort((a, b) => {
                    if (!a.data && !b.data) return 0;
                    if (!a.data) return 1;
                    if (!b.data) return -1;
                    return new Date(a.data).getTime() - new Date(b.data).getTime();
                  })
                  .map((date) => {
                    const isEditing = editingDateId === date.id;
                    const isProva = date.descricao.toLowerCase().includes('prova') || date.descricao.toLowerCase().includes('aplicação');
                    const isPast = date.data ? new Date(date.data + 'T12:00:00') < new Date() : false;
                    const daysLeft = date.data
                      ? Math.ceil((new Date(date.data + 'T12:00:00').getTime() - Date.now()) / (1000 * 60 * 60 * 24))
                      : null;

                    if (isEditing) {
                      return (
                        <div
                          key={date.id}
                          style={{
                            padding: 'var(--spacing-md)',
                            background: 'rgba(99,102,241,0.07)',
                            border: '1px solid rgba(99,102,241,0.3)',
                            borderRadius: 'var(--radius-sm)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '8px',
                          }}
                        >
                          <input
                            type="text"
                            className="form-input"
                            autoFocus
                            value={dateEditValues.descricao}
                            onChange={(e) => setDateEditValues(prev => ({ ...prev, descricao: e.target.value }))}
                            style={{ fontSize: '0.85rem', padding: '6px 10px' }}
                          />
                          <input
                            type="date"
                            className="form-input"
                            value={dateEditValues.data}
                            onChange={(e) => setDateEditValues(prev => ({ ...prev, data: e.target.value }))}
                            style={{ fontSize: '0.85rem', padding: '6px 10px' }}
                          />
                          <div style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end' }}>
                            <button className="btn btn-secondary btn-sm" onClick={handleCancelEditDate}>Cancelar</button>
                            <button className="btn btn-primary btn-sm" onClick={() => handleSaveDate(date.id)} disabled={savingDate}>
                              {savingDate ? <div className="spinner" style={{ width: '12px', height: '12px' }} /> : <><Check size={13} /> Salvar</>}
                            </button>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={date.id}
                        className="date-row"
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 'var(--spacing-md)',
                          padding: '10px var(--spacing-md)',
                          background: isProva
                            ? 'rgba(244,63,94,0.06)'
                            : isPast
                              ? 'rgba(255,255,255,0.01)'
                              : 'rgba(99,102,241,0.04)',
                          border: `1px solid ${isProva ? 'rgba(244,63,94,0.2)' : isPast ? 'rgba(255,255,255,0.04)' : 'rgba(99,102,241,0.12)'}`,
                          borderRadius: 'var(--radius-sm)',
                          opacity: isPast ? 0.6 : 1,
                          transition: 'background 0.15s',
                        }}
                      >
                        <div style={{
                          width: '8px', height: '8px', borderRadius: '50%', flexShrink: 0,
                          background: isProva ? '#f43f5e' : isPast ? 'var(--color-text-muted)' : '#6366f1',
                          boxShadow: isProva ? '0 0 8px rgba(244,63,94,0.5)' : 'none',
                        }} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: '0.85rem', color: isPast ? 'var(--color-text-muted)' : 'var(--color-text-primary)' }}>
                            {date.descricao}
                          </div>
                          {date.data && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '1px' }}>
                              {new Date(date.data + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' })}
                            </div>
                          )}
                          {!date.data && date.data_texto && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: '1px', fontStyle: 'italic' }}>
                              {date.data_texto}
                            </div>
                          )}
                        </div>
                        {daysLeft !== null && !isPast && (
                          <span style={{
                            fontSize: '0.7rem', fontWeight: 800, padding: '2px 8px',
                            borderRadius: 'var(--radius-full)',
                            background: isProva ? 'rgba(244,63,94,0.12)' : 'rgba(99,102,241,0.12)',
                            color: isProva ? '#fda4af' : 'var(--color-accent-primary-light)',
                            flexShrink: 0,
                          }}>
                            {daysLeft}d
                          </span>
                        )}
                        {isPast && <Check size={14} color="#10b981" style={{ flexShrink: 0 }} />}
                        {/* Ações */}
                        <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                          <button
                            title="Editar data"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '4px', minWidth: 'unset', opacity: 0.6 }}
                            onClick={() => handleStartEditDate(date)}
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            title="Excluir data"
                            className="btn btn-ghost btn-sm"
                            style={{ padding: '4px', minWidth: 'unset', opacity: 0.6, color: '#ef4444' }}
                            onClick={() => handleDeleteDate(date.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    );
                  })
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Seção: Tópicos Resumidos */}
      {editalAtivo.topicos && editalAtivo.topicos.length > 0 && (
        <div className="glass-card" style={{ marginTop: 'var(--spacing-lg)', padding: 'var(--spacing-lg)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--spacing-md)' }}>
            <h3 style={{ fontSize: '1rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <BookMarked size={16} color="var(--color-accent-primary-light)" />
              Conteúdo Programático ({editalAtivo.topicos.length} tópicos)
            </h3>
            <a href="/topicos" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
              Ver tudo <ChevronRight size={14} />
            </a>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 'var(--spacing-sm)' }}>
            {editalAtivo.topicos.slice(0, 12).map((topico) => (
              <div
                key={topico.id}
                style={{
                  padding: '8px var(--spacing-md)',
                  background: 'rgba(255,255,255,0.02)',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${topico.estudado ? 'rgba(16,185,129,0.2)' : 'rgba(255,255,255,0.05)'}`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <div style={{
                  width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0,
                  background: topico.estudado ? '#10b981' : topico.prioridade === 'alta' ? '#ef4444' : topico.prioridade === 'media' ? '#f59e0b' : '#6366f1',
                }} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '1px' }}>{topico.disciplina}</div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 600, color: topico.estudado ? 'var(--color-text-muted)' : 'var(--color-text-primary)', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {topico.assunto}
                  </div>
                </div>
              </div>
            ))}
            {editalAtivo.topicos.length > 12 && (
              <div style={{ padding: '8px var(--spacing-md)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-text-muted)', fontSize: '0.82rem' }}>
                +{editalAtivo.topicos.length - 12} mais...
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
