import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  HelpCircle,
  Sparkles,
  CheckCircle,
  XCircle,
  BookOpen,
  Check,
  AlertCircle,
} from 'lucide-react';
import type { Topico, Questao } from '../types';
import api from '../services/api';
import { useEdital } from '../context/EditalContext';

export default function QuestoesPage() {
  const location = useLocation();
  const state = location.state as { selectedTopicoId?: string } | null;

  const { editalAtivo, editais } = useEdital();
  const selectedEditalId = editalAtivo?.id ?? '';

  const [topicos, setTopicos] = useState<Topico[]>([]);
  const [selectedTopicoId, setSelectedTopicoId] = useState<string>('');
  const [questoes, setQuestoes] = useState<Questao[]>([]);
  
  // Estados de Geração
  const [generating, setGenerating] = useState(false);
  const [quantidade, setQuantidade] = useState<number>(5);
  const [tipoQuestao, setTipoQuestao] = useState<'multipla_escolha' | 'certo_errado'>('multipla_escolha');

  // Estados de Interação
  const [respostasUsuario, setRespostasUsuario] = useState<Record<string, string>>({}); // { questaoId: alternativa }
  const [submittingRes, setSubmittingRes] = useState<Record<string, boolean>>({});
  const [feedbackQuestoes, setFeedbackQuestoes] = useState<Record<string, { acertou: boolean; resposta_correta: string; explicacao: string }>>({}); 

  useEffect(() => {
    if (selectedEditalId) {
      loadTopicos(selectedEditalId);
    } else {
      setTopicos([]);
      setQuestoes([]);
    }
  }, [selectedEditalId]);

  useEffect(() => {
    if (selectedTopicoId) {
      loadQuestoes(selectedTopicoId);
    } else {
      setQuestoes([]);
    }
  }, [selectedTopicoId]);

  const loadTopicos = async (editalId: string) => {
    try {
      const { data } = await api.get(`/topicos/?edital_pk=${editalId}`);
      const list = data.results || data;
      setTopicos(list);

      if (list.length > 0) {
        if (state?.selectedTopicoId && list.some((t: Topico) => t.id === state.selectedTopicoId)) {
          setSelectedTopicoId(state.selectedTopicoId);
        } else {
          setSelectedTopicoId(list[0].id);
        }
      } else {
        setSelectedTopicoId('');
      }
    } catch (err) {
      console.error('Erro ao buscar tópicos:', err);
    }
  };

  const loadQuestoes = async (topicoId: string) => {
    try {
      const { data } = await api.get(`/questoes/?topico=${topicoId}`);
      const list = data.results || data;
      setQuestoes(list);
      
      // Carregar feedbacks das questões que já foram respondidas anteriormente
      const newFeedback: Record<string, { acertou: boolean; resposta_correta: string; explicacao: string }> = {};
      const newRespostas: Record<string, string> = {};
      
      list.forEach((q: Questao) => {
        if (q.respondida) {
          newFeedback[q.id] = {
            acertou: q.acertou ?? false,
            resposta_correta: q.resposta_correta,
            explicacao: q.explicacao,
          };
          newRespostas[q.id] = q.resposta_correta; // Apenas para mostrar a alternativa marcada/correta
        }
      });
      
      setFeedbackQuestoes(newFeedback);
      setRespostasUsuario(newRespostas);
    } catch (err) {
      console.error('Erro ao buscar questões:', err);
    }
  };

  const handleGerarQuestoes = async () => {
    if (!selectedTopicoId) return;
    setGenerating(true);
    try {
      const savedConfig = localStorage.getItem('destrinchei_config');
      let aiConfig = {};
      if (savedConfig) {
        try {
          aiConfig = JSON.parse(savedConfig);
        } catch (e) {
          console.error(e);
        }
      }

      await api.post(`/editais/${selectedEditalId}/gerar-questoes/`, {
        topico_id: selectedTopicoId,
        quantidade,
        tipo: tipoQuestao,
        ...aiConfig,
      });

      // Recarregar lista de questões
      await loadQuestoes(selectedTopicoId);
    } catch (err) {
      console.error('Erro ao gerar questões:', err);
      alert('Erro ao gerar questões. Tente novamente.');
    } finally {
      setGenerating(false);
    }
  };

  const handleResponder = async (questaoId: string) => {
    const resposta = respostasUsuario[questaoId];
    if (!resposta) return;

    setSubmittingRes(prev => ({ ...prev, [questaoId]: true }));
    try {
      const { data } = await api.post(`/questoes/${questaoId}/responder/`, {
        resposta,
      });

      setFeedbackQuestoes(prev => ({
        ...prev,
        [questaoId]: {
          acertou: data.acertou,
          resposta_correta: data.resposta_correta,
          explicacao: data.explicacao,
        },
      }));
    } catch (err) {
      console.error('Erro ao enviar resposta:', err);
    } finally {
      setSubmittingRes(prev => ({ ...prev, [questaoId]: false }));
    }
  };

  const handleSelectAlternativa = (questaoId: string, altKey: string) => {
    // Se a questão já foi respondida/avaliada, não permitir mudar a opção
    if (feedbackQuestoes[questaoId]) return;
    
    setRespostasUsuario(prev => ({
      ...prev,
      [questaoId]: altKey,
    }));
  };

  // Helper para extrair a letra da alternativa (Ex: "A) ..." -> "A")
  const getAlternativaLetra = (texto: string) => {
    const match = texto.match(/^([A-Ea-e])\)/);
    return match ? match[1].toUpperCase() : texto.substring(0, 1).toUpperCase();
  };

  return (
    <div>
      <div className="page-header">
        <h1>Banco de Questões</h1>
        <p>Treine com simulados direcionados para sua aprovação</p>
      </div>

      {editais.length === 0 ? (
        <div className="glass-card hero-section" style={{ padding: '3.5rem 2rem' }}>
          <div className="hero-content">
            <div className="hero-icon">
              <HelpCircle size={36} color="white" />
            </div>
            <h2 className="hero-title">Estude com Questões Inteligentes</h2>
            <p className="hero-subtitle">
              Nenhum edital cadastrado no sistema. Vá até a seção "Meus Editais"
              para enviar o PDF do seu concurso e começar a treinar com questões!
            </p>
          </div>
        </div>
      ) : (
        <div className="cronograma-container">
          {/* Coluna Esquerda: Seletor de Tópicos e Form de Geração */}
          <div className="cronograma-col-main" style={{ gap: 'var(--spacing-lg)' }}>
            
            {/* Seletor de Tópico */}
            <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label" style={{ marginBottom: '8px' }}>Selecione o Tópico para Praticar:</label>
                {topicos.length === 0 ? (
                  <span className="text-muted" style={{ fontSize: '0.85rem' }}>Nenhum tópico disponível neste edital. Processe o edital primeiro.</span>
                ) : (
                  <select
                    className="form-select"
                    value={selectedTopicoId}
                    onChange={(e) => setSelectedTopicoId(e.target.value)}
                  >
                    {topicos.map((topico) => (
                      <option key={topico.id} value={topico.id}>
                        [{topico.disciplina}] {topico.assunto}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            {/* Listagem das Questões do Tópico */}
            {selectedTopicoId && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
                {questoes.length === 0 ? (
                  <div className="glass-card" style={{ padding: '3rem var(--spacing-lg)', textAlign: 'center' }}>
                    <AlertCircle size={32} className="text-muted" style={{ margin: '0 auto 12px' }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 800, marginBottom: '6px' }}>Nenhuma Questão Criada</h3>
                    <p className="text-muted" style={{ fontSize: '0.88rem', maxWidth: '400px', margin: '0 auto 1.5rem' }}>
                      Não há questões cadastradas para este tópico. Utilize o painel lateral para gerar novas questões de forma personalizada com a IA.
                    </p>
                  </div>
                ) : (
                  questoes.map((questao, idx) => {
                    const feedback = feedbackQuestoes[questao.id];
                    const respostaSel = respostasUsuario[questao.id];
                    const isRespondida = !!feedback;

                    return (
                      <div
                        key={questao.id}
                        className={`glass-card study-task-card ${isRespondida ? (feedback.acertou ? 'completed' : 'errada') : ''}`}
                        style={{
                          margin: 0,
                          padding: 'var(--spacing-lg)',
                          borderLeftWidth: '4px',
                          borderLeftColor: isRespondida
                            ? (feedback.acertou ? '#10b981' : '#ef4444')
                            : 'var(--color-accent-primary)',
                        }}
                      >
                        {/* Cabeçalho do Card */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 'var(--spacing-md)' }}>
                          <span className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 700 }}>
                            Questão {idx + 1}
                          </span>
                          <span className="badge badge-media" style={{ fontSize: '0.65rem' }}>
                            {questao.dificuldade.toUpperCase()}
                          </span>
                        </div>

                        {/* Enunciado */}
                        <p style={{ fontSize: '0.96rem', fontWeight: 600, color: 'var(--color-text-primary)', lineHeight: 1.6, marginBottom: 'var(--spacing-lg)' }}>
                          {questao.enunciado}
                        </p>

                        {/* Alternativas */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', marginBottom: 'var(--spacing-lg)' }}>
                          {questao.alternativas.map((alt) => {
                            const altLetra = getAlternativaLetra(alt);
                            const isSelected = respostaSel === altLetra;
                            const isCorrectAnswer = isRespondida && altLetra === feedback.resposta_correta;
                            const isWrongSelection = isRespondida && isSelected && !feedback.acertou;

                            let altClass = 'btn btn-secondary';
                            let altStyle: React.CSSProperties = {
                              textAlign: 'left',
                              whiteSpace: 'normal',
                              display: 'flex',
                              alignItems: 'center',
                              padding: '12px var(--spacing-md)',
                              borderRadius: 'var(--radius-sm)',
                              width: '100%',
                              fontFamily: 'inherit',
                              fontSize: '0.88rem',
                              fontWeight: 500,
                              justifyContent: 'flex-start',
                              transition: 'all 0.15s ease',
                              background: 'rgba(255,255,255,0.01)',
                            };

                            if (isCorrectAnswer) {
                              altStyle.background = 'rgba(16, 185, 129, 0.12)';
                              altStyle.borderColor = '#10b981';
                              altStyle.color = '#a7f3d0';
                            } else if (isWrongSelection) {
                              altStyle.background = 'rgba(239, 68, 68, 0.12)';
                              altStyle.borderColor = '#ef4444';
                              altStyle.color = '#fecdd3';
                            } else if (isSelected) {
                              altStyle.background = 'rgba(99, 102, 241, 0.15)';
                              altStyle.borderColor = 'var(--color-accent-primary)';
                              altStyle.color = 'var(--color-accent-primary-light)';
                            }

                            return (
                              <button
                                key={alt}
                                className={altClass}
                                style={altStyle}
                                onClick={() => handleSelectAlternativa(questao.id, altLetra)}
                                disabled={isRespondida}
                              >
                                <div style={{
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  border: '1px solid currentColor',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  marginRight: '12px',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                  flexShrink: 0
                                }}>
                                  {isCorrectAnswer ? <Check size={12} /> : altLetra}
                                </div>
                                <span style={{ flex: 1 }}>{alt.replace(/^([A-Ea-e]\)\s*)/, '')}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Botão de Envio */}
                        {!isRespondida && (
                          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-primary"
                              disabled={!respostaSel || submittingRes[questao.id]}
                              onClick={() => handleResponder(questao.id)}
                            >
                              Responder Questão
                            </button>
                          </div>
                        )}

                        {/* Explicação da IA pós-resposta */}
                        {isRespondida && (
                          <div className="animate-slide-in" style={{
                            marginTop: 'var(--spacing-lg)',
                            padding: 'var(--spacing-md)',
                            background: 'rgba(0,0,0,0.18)',
                            borderRadius: 'var(--radius-sm)',
                            border: '1px solid var(--color-border)',
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                              {feedback.acertou ? (
                                <CheckCircle size={18} color="#10b981" />
                              ) : (
                                <XCircle size={18} color="#ef4444" />
                              )}
                              <strong style={{ fontSize: '0.9rem', color: feedback.acertou ? '#10b981' : '#ef4444' }}>
                                {feedback.acertou ? 'Você Acertou!' : `Você Errou. Resposta correta: Alternativa ${feedback.resposta_correta}`}
                              </strong>
                            </div>
                            
                            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', borderTop: '1px solid rgba(255,255,255,0.05)', paddingTop: '8px' }}>
                              <BookOpen size={14} className="text-muted" style={{ marginTop: '2px', flexShrink: 0 }} />
                              <div>
                                <strong style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)', display: 'block', marginBottom: '2px' }}>
                                  Justificativa / Comentário da Banca:
                                </strong>
                                <p className="text-muted" style={{ fontSize: '0.85rem', lineHeight: 1.5, margin: 0 }}>
                                  {feedback.explicacao}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Coluna Direita: Formulário de Geração */}
          <div className="cronograma-col-sidebar">
            <div className="glass-card" style={{ padding: 'var(--spacing-lg)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: 'var(--spacing-md)', borderBottom: '1px solid var(--color-border)', paddingBottom: 'var(--spacing-sm)' }}>
                <Sparkles size={18} color="var(--color-accent-primary-light)" />
                <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>Gerador de Questões IA</h3>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
                
                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Tipo de Questão:</label>
                  <select
                    className="form-select"
                    value={tipoQuestao}
                    onChange={(e) => setTipoQuestao(e.target.value as 'multipla_escolha' | 'certo_errado')}
                  >
                    <option value="multipla_escolha">Múltipla Escolha (A - E)</option>
                    <option value="certo_errado">Certo ou Errado (C / E)</option>
                  </select>
                </div>

                <div className="form-group" style={{ margin: 0 }}>
                  <label className="form-label">Quantidade de Questões:</label>
                  <select
                    className="form-select"
                    value={quantidade}
                    onChange={(e) => setQuantidade(parseInt(e.target.value))}
                  >
                    <option value="3">3 Questões</option>
                    <option value="5">5 Questões</option>
                    <option value="10">10 Questões</option>
                  </select>
                </div>

                <button
                  className="btn btn-primary"
                  style={{ width: '100%', padding: '0.75rem', justifyContent: 'center' }}
                  onClick={handleGerarQuestoes}
                  disabled={generating || !selectedTopicoId}
                >
                  {generating ? (
                    <>
                      <div className="spinner" style={{ width: '16px', height: '16px' }} />
                      <span>Gerando Questões...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={16} />
                      <span>Gerar Simulado com IA</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
