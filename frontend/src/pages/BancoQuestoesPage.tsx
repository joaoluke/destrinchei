import { useState, useEffect, useCallback } from 'react';
import {
  Database,
  RefreshCw,
  CheckCircle,
  XCircle,
  ExternalLink,
  Play,
  BarChart2,
  ChevronDown,
  ChevronUp,
  Loader2,
  AlertTriangle,
  Link,
  Tag,
  KeyRound,
  X,
} from 'lucide-react';
import type { QuestaoExterna, ScrapingFiltros } from '../types';
import api from '../services/api';

const URL_PADRAO =
  'https://www.qconcursos.com/questoes-de-concursos/questoes?discipline_ids%5B%5D=9&examining_board_ids%5B%5D=61&examining_board_ids%5B%5D=73&job_ids%5B%5D=840&job_ids%5B%5D=8064&job_ids%5B%5D=9154';

function parsearFiltrosDeUrl(rawUrl: string): ScrapingFiltros | null {
  try {
    const u = new URL(rawUrl.trim());
    const p = u.searchParams;
    const discipline_ids = p.getAll('discipline_ids[]').map(Number).filter(Boolean);
    const examining_board_ids = p.getAll('examining_board_ids[]').map(Number).filter(Boolean);
    const job_ids = p.getAll('job_ids[]').map(Number).filter(Boolean);
    if (!discipline_ids.length && !examining_board_ids.length && !job_ids.length) return null;
    return { discipline_ids, examining_board_ids, job_ids };
  } catch {
    return null;
  }
}

interface Stats {
  total: number;
  respondidas: number;
  acertadas: number;
  taxa_acerto: number;
  por_banca: { banca: string; total: number }[];
  por_disciplina: { disciplina: string; total: number }[];
}

export default function BancoQuestoesPage() {
  const [questoes, setQuestoes] = useState<QuestaoExterna[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(false);
  const [scrapingStatus, setScrapingStatus] = useState<'idle' | 'enfileirado' | 'concluido' | 'erro'>('idle');
  const [taskId, setTaskId] = useState<string | null>(null);
  const [scrapingMsg, setScrapingMsg] = useState('');

  // Form de scraping
  const [urlInput, setUrlInput] = useState(URL_PADRAO);
  const [filtrosParsed, setFiltrosParsed] = useState<ScrapingFiltros | null>(parsearFiltrosDeUrl(URL_PADRAO));
  const [urlErro, setUrlErro] = useState('');
  const [disciplinaLabel, setDisciplinaLabel] = useState('Direito Penal');
  const [cargoLabel, setCargoLabel] = useState('Guarda Civil Municipal');
  const [maxPaginas, setMaxPaginas] = useState(3);
  const [showLogin, setShowLogin] = useState(false);
  const [emailQC, setEmailQC] = useState('');
  const [senhaQC, setSenhaQC] = useState('');

  // Filtros de exibição
  const [filtroBanca, setFiltroBanca] = useState('');
  const [filtroDisciplina, setFiltroDisciplina] = useState('');
  const [filtroRespondida, setFiltroRespondida] = useState<'' | 'true' | 'false'>('');

  // Respostas e feedback
  const [respostasUsuario, setRespostasUsuario] = useState<Record<string, string>>({});
  const [feedbacks, setFeedbacks] = useState<Record<string, { acertou: boolean | null; gabarito: string }>>({});
  const [submitting, setSubmitting] = useState<Record<string, boolean>>({});
  const [expandidas, setExpandidas] = useState<Record<string, boolean>>({});

  const handleUrlChange = (value: string) => {
    setUrlInput(value);
    const parsed = parsearFiltrosDeUrl(value);
    if (parsed) {
      setFiltrosParsed(parsed);
      setUrlErro('');
    } else {
      setFiltrosParsed(null);
      setUrlErro(value.trim() ? 'URL inválida ou sem filtros reconhecidos (discipline_ids, examining_board_ids, job_ids)' : '');
    }
  };

  const loadQuestoes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filtroBanca) params.set('banca', filtroBanca);
      if (filtroDisciplina) params.set('disciplina', filtroDisciplina);
      if (filtroRespondida) params.set('respondida', filtroRespondida);
      const { data } = await api.get(`/questoes-externas/?${params}`);
      const lista: QuestaoExterna[] = data.results ?? data;
      setQuestoes(lista);
      const feedbackInicial: Record<string, { acertou: boolean | null; gabarito: string }> = {};
      lista.forEach((q) => {
        if (q.respondida) feedbackInicial[q.id] = { acertou: q.acertou, gabarito: q.gabarito };
      });
      setFeedbacks(feedbackInicial);
    } catch (err) {
      console.error('Erro ao carregar questões:', err);
    } finally {
      setLoading(false);
    }
  }, [filtroBanca, filtroDisciplina, filtroRespondida]);

  const loadStats = useCallback(async () => {
    try {
      const { data } = await api.get('/questoes-externas/stats/');
      setStats(data);
    } catch {}
  }, []);

  useEffect(() => {
    loadQuestoes();
    loadStats();
  }, [loadQuestoes, loadStats]);

  // Polling do status da tarefa
  useEffect(() => {
    if (!taskId || scrapingStatus !== 'enfileirado') return;
    const interval = setInterval(async () => {
      try {
        const { data } = await api.get(`/scraping/status/${taskId}/`);
        if (data.status === 'SUCCESS') {
          setScrapingStatus('concluido');
          const r = data.resultado;
          setScrapingMsg(`Concluído! ${r?.salvas ?? 0} novas questões salvas${r?.duplicadas ? ` · ${r.duplicadas} já existiam` : ''}`);
          clearInterval(interval);
          loadQuestoes();
          loadStats();
        } else if (data.status === 'FAILURE') {
          setScrapingStatus('erro');
          setScrapingMsg(`Erro: ${data.erro ?? 'falha desconhecida'}`);
          clearInterval(interval);
        }
      } catch {}
    }, 4000);
    return () => clearInterval(interval);
  }, [taskId, scrapingStatus, loadQuestoes, loadStats]);

  const handleDispariarScraping = async () => {
    if (!filtrosParsed) return;
    setScrapingStatus('enfileirado');
    setScrapingMsg('Enviando tarefa...');
    try {
      const { data } = await api.post('/scraping/disparar/', {
        filtros: filtrosParsed,
        max_paginas: maxPaginas,
        cargo: cargoLabel,
        email: emailQC || undefined,
        senha: senhaQC || undefined,
      });
      setTaskId(data.task_id);
      setScrapingMsg(`Raspando ${maxPaginas} página(s)... aguarde`);
    } catch (err: any) {
      setScrapingStatus('erro');
      setScrapingMsg(err?.response?.data?.error ?? 'Erro ao iniciar scraping');
    }
  };

  const handleSelectAlternativa = (questaoId: string, letra: string) => {
    if (feedbacks[questaoId]) return;
    setRespostasUsuario((prev) => ({ ...prev, [questaoId]: letra }));
  };

  const handleResponder = async (questaoId: string) => {
    const resposta = respostasUsuario[questaoId];
    if (!resposta) return;
    setSubmitting((prev) => ({ ...prev, [questaoId]: true }));
    try {
      const { data } = await api.post(`/questoes-externas/${questaoId}/responder/`, { resposta });
      setFeedbacks((prev) => ({ ...prev, [questaoId]: { acertou: data.acertou, gabarito: data.gabarito } }));
    } catch (err) {
      console.error('Erro ao responder:', err);
    } finally {
      setSubmitting((prev) => ({ ...prev, [questaoId]: false }));
    }
  };

  const getLetra = (texto: string) => {
    const m = texto.match(/^([A-Ea-e])\)/);
    return m ? m[1].toUpperCase() : texto.substring(0, 1).toUpperCase();
  };

  const toggleExpandida = (id: string) =>
    setExpandidas((prev) => ({ ...prev, [id]: !prev[id] }));

  const statusColor = {
    idle: 'var(--color-accent-primary-light)',
    enfileirado: 'var(--color-accent-warning)',
    concluido: 'var(--color-accent-success)',
    erro: 'var(--color-accent-danger)',
  }[scrapingStatus];

  return (
    <div>
      <div className="page-header">
        <h1>Banco de Questões Externas</h1>
        <p>Raspe questões do QConcursos colando o link com os filtros desejados</p>
      </div>

      {/* Stats */}
      {stats && stats.total > 0 && (
        <div className="stats-grid" style={{ marginBottom: 'var(--spacing-lg)' }}>
          <div className="stat-card">
            <div className="stat-label">Total</div>
            <div className="stat-value">{stats.total}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Respondidas</div>
            <div className="stat-value">{stats.respondidas}</div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Taxa de Acerto</div>
            <div className="stat-value" style={{ color: stats.taxa_acerto >= 70 ? 'var(--color-accent-success)' : stats.taxa_acerto >= 50 ? 'var(--color-accent-warning)' : 'var(--color-accent-danger)' }}>
              {stats.taxa_acerto}%
            </div>
          </div>
          <div className="stat-card">
            <div className="stat-label">Bancas</div>
            <div className="stat-value">{stats.por_banca.length}</div>
          </div>
        </div>
      )}

      {/* Formulário de scraping */}
      <div className="card" style={{ marginBottom: 'var(--spacing-lg)', borderLeft: `3px solid ${statusColor}` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--spacing-md)' }}>
          <Database size={18} style={{ color: 'var(--color-accent-primary-light)', flexShrink: 0 }} />
          <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>Raspar do QConcursos</span>
        </div>

        {/* URL input */}
        <div style={{ marginBottom: 'var(--spacing-md)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
            <Link size={12} />
            URL do QConcursos com filtros
          </label>
          <div style={{ display: 'flex', gap: '8px' }}>
            <input
              value={urlInput}
              onChange={(e) => handleUrlChange(e.target.value)}
              placeholder="https://www.qconcursos.com/questoes-de-concursos/questoes?discipline_ids[]=9&..."
              style={{
                flex: 1,
                padding: '9px 12px',
                borderRadius: 'var(--radius-sm)',
                border: `1px solid ${urlErro ? 'var(--color-accent-danger)' : filtrosParsed ? 'var(--color-accent-success)' : 'var(--color-border)'}`,
                background: 'var(--color-bg-glass)',
                color: 'var(--color-text-primary)',
                fontSize: '0.82rem',
                fontFamily: 'monospace',
              }}
            />
            {urlInput && (
              <button onClick={() => handleUrlChange('')} className="btn btn-ghost" style={{ padding: '8px' }}>
                <X size={15} />
              </button>
            )}
          </div>
          {urlErro && (
            <p style={{ fontSize: '0.75rem', color: 'var(--color-accent-danger)', marginTop: '4px' }}>{urlErro}</p>
          )}
          {filtrosParsed && (
            <div style={{ display: 'flex', gap: '6px', marginTop: '8px', flexWrap: 'wrap' }}>
              {filtrosParsed.discipline_ids.length > 0 && (
                <span style={{ fontSize: '0.7rem', padding: '2px 10px', borderRadius: '20px', background: 'rgba(99,102,241,0.12)', color: 'var(--color-accent-primary-light)', fontWeight: 700 }}>
                  Disciplinas: {filtrosParsed.discipline_ids.join(', ')}
                </span>
              )}
              {filtrosParsed.examining_board_ids.length > 0 && (
                <span style={{ fontSize: '0.7rem', padding: '2px 10px', borderRadius: '20px', background: 'rgba(16,185,129,0.1)', color: 'var(--color-accent-success)', fontWeight: 700 }}>
                  Bancas: {filtrosParsed.examining_board_ids.join(', ')}
                </span>
              )}
              {filtrosParsed.job_ids.length > 0 && (
                <span style={{ fontSize: '0.7rem', padding: '2px 10px', borderRadius: '20px', background: 'rgba(245,158,11,0.1)', color: 'var(--color-accent-warning)', fontWeight: 700 }}>
                  Cargos: {filtrosParsed.job_ids.join(', ')}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Linha com disciplina, cargo e páginas */}
        <div style={{ display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap', marginBottom: 'var(--spacing-md)' }}>
          <div style={{ flex: 2, minWidth: '160px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
              <Tag size={12} />
              Disciplina (rótulo)
            </label>
            <input
              value={disciplinaLabel}
              onChange={(e) => setDisciplinaLabel(e.target.value)}
              placeholder="Ex: Direito Penal"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}
            />
          </div>
          <div style={{ flex: 2, minWidth: '160px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
              <Tag size={12} />
              Cargo (rótulo)
            </label>
            <input
              value={cargoLabel}
              onChange={(e) => setCargoLabel(e.target.value)}
              placeholder="Ex: Guarda Civil Municipal"
              style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}
            />
          </div>
          <div style={{ minWidth: '100px' }}>
            <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '6px' }}>
              Páginas
            </label>
            <input
              type="number"
              min={1}
              max={50}
              value={maxPaginas}
              onChange={(e) => setMaxPaginas(Math.max(1, Number(e.target.value)))}
              style={{ width: '100%', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}
            />
          </div>
        </div>

        {/* Login opcional */}
        <div style={{ marginBottom: 'var(--spacing-md)' }}>
          <button
            onClick={() => setShowLogin(!showLogin)}
            style={{ background: 'none', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--color-text-muted)', padding: 0 }}
          >
            <KeyRound size={13} />
            Login QConcursos (opcional — necessário para ver gabarito)
            {showLogin ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </button>
          {showLogin && (
            <div style={{ display: 'flex', gap: 'var(--spacing-md)', marginTop: '10px', flexWrap: 'wrap' }}>
              <input
                type="email"
                value={emailQC}
                onChange={(e) => setEmailQC(e.target.value)}
                placeholder="seu@email.com"
                style={{ flex: 1, minWidth: '180px', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}
              />
              <input
                type="password"
                value={senhaQC}
                onChange={(e) => setSenhaQC(e.target.value)}
                placeholder="Senha"
                style={{ flex: 1, minWidth: '140px', padding: '8px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}
              />
            </div>
          )}
        </div>

        {/* Botão + feedback */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-sm)' }}>
          {scrapingMsg ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', color: statusColor }}>
              {scrapingStatus === 'enfileirado' && <Loader2 size={13} className="spin" />}
              {scrapingStatus === 'concluido' && <CheckCircle size={13} />}
              {scrapingStatus === 'erro' && <AlertTriangle size={13} />}
              {scrapingMsg}
            </div>
          ) : (
            <p style={{ fontSize: '0.78rem', color: 'var(--color-text-muted)' }}>
              Cole a URL do QConcursos com os filtros que quiser
            </p>
          )}
          <button
            onClick={handleDispariarScraping}
            disabled={!filtrosParsed || scrapingStatus === 'enfileirado'}
            className="btn btn-primary"
          >
            {scrapingStatus === 'enfileirado'
              ? <><Loader2 size={15} className="spin" /> Raspando...</>
              : <><Play size={15} /> Raspar Questões</>}
          </button>
        </div>
      </div>

      {/* Filtros de exibição */}
      <div className="card" style={{ marginBottom: 'var(--spacing-lg)', display: 'flex', gap: 'var(--spacing-md)', flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '4px' }}>Banca</label>
          <input value={filtroBanca} onChange={(e) => setFiltroBanca(e.target.value)} placeholder="Ex: FEPESE"
            style={{ width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }} />
        </div>
        <div style={{ flex: 1, minWidth: '140px' }}>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '4px' }}>Disciplina</label>
          <input value={filtroDisciplina} onChange={(e) => setFiltroDisciplina(e.target.value)} placeholder="Ex: Direito Penal"
            style={{ width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }} />
        </div>
        <div style={{ minWidth: '130px' }}>
          <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--color-text-muted)', marginBottom: '4px' }}>Status</label>
          <select value={filtroRespondida} onChange={(e) => setFiltroRespondida(e.target.value as '' | 'true' | 'false')}
            style={{ width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-border)', background: 'var(--color-bg-glass)', color: 'var(--color-text-primary)', fontSize: '0.85rem' }}>
            <option value="">Todas</option>
            <option value="false">Não respondidas</option>
            <option value="true">Respondidas</option>
          </select>
        </div>
        <button onClick={loadQuestoes} className="btn btn-ghost" style={{ padding: '7px 14px' }}>
          <RefreshCw size={15} /> Atualizar
        </button>
      </div>

      {/* Lista de questões */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 'var(--spacing-xl)', color: 'var(--color-text-muted)' }}>
          <Loader2 size={28} className="spin" style={{ marginBottom: 'var(--spacing-sm)' }} />
          <p>Carregando questões...</p>
        </div>
      ) : questoes.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: 'var(--spacing-xl)' }}>
          <Database size={40} style={{ color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-md)' }} />
          <h3 style={{ color: 'var(--color-text-secondary)' }}>Nenhuma questão ainda</h3>
          <p style={{ color: 'var(--color-text-muted)', fontSize: '0.88rem', marginTop: 'var(--spacing-sm)' }}>
            Cole uma URL do QConcursos acima e clique em "Raspar Questões".
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
          <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted)', marginBottom: 'var(--spacing-xs)' }}>
            <BarChart2 size={14} style={{ verticalAlign: 'middle', marginRight: '4px' }} />
            {questoes.length} questão(ões)
          </div>

          {questoes.map((questao, idx) => {
            const feedback = feedbacks[questao.id];
            const respostaUsuario = respostasUsuario[questao.id];
            const expandida = expandidas[questao.id] ?? true;

            return (
              <div key={questao.id} className="card" style={{
                borderLeft: `3px solid ${feedback ? (feedback.acertou ? 'var(--color-accent-success)' : feedback.acertou === false ? 'var(--color-accent-danger)' : 'var(--color-border)') : 'var(--color-border)'}`,
              }}>
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 'var(--spacing-sm)', cursor: 'pointer' }} onClick={() => toggleExpandida(questao.id)}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--spacing-sm)', flex: 1 }}>
                    <span style={{ minWidth: '28px', height: '28px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'var(--color-bg-glass)', fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-text-muted)', flexShrink: 0 }}>
                      {idx + 1}
                    </span>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        {questao.banca && <span style={{ fontSize: '0.7rem', fontWeight: 700, background: 'rgba(99,102,241,0.12)', color: 'var(--color-accent-primary-light)', padding: '2px 8px', borderRadius: '20px' }}>{questao.banca}</span>}
                        {questao.disciplina && <span style={{ fontSize: '0.7rem', background: 'var(--color-bg-glass)', color: 'var(--color-text-muted)', padding: '2px 8px', borderRadius: '20px' }}>{questao.disciplina}</span>}
                        {questao.ano && <span style={{ fontSize: '0.7rem', background: 'var(--color-bg-glass)', color: 'var(--color-text-muted)', padding: '2px 8px', borderRadius: '20px' }}>{questao.ano}</span>}
                        {questao.concurso && <span style={{ fontSize: '0.7rem', background: 'var(--color-bg-glass)', color: 'var(--color-text-muted)', padding: '2px 8px', borderRadius: '20px', maxWidth: '260px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{questao.concurso}</span>}
                      </div>
                      <p style={{ fontSize: '0.9rem', lineHeight: 1.6, margin: 0 }}>
                        {expandida ? questao.enunciado : questao.enunciado.slice(0, 120) + (questao.enunciado.length > 120 ? '…' : '')}
                      </p>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                    {feedback && (feedback.acertou ? <CheckCircle size={18} style={{ color: 'var(--color-accent-success)' }} /> : feedback.acertou === false ? <XCircle size={18} style={{ color: 'var(--color-accent-danger)' }} /> : null)}
                    {questao.url_fonte && (
                      <a href={questao.url_fonte} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} style={{ color: 'var(--color-text-muted)' }} title="Ver no QConcursos">
                        <ExternalLink size={14} />
                      </a>
                    )}
                    {expandida ? <ChevronUp size={16} style={{ color: 'var(--color-text-muted)' }} /> : <ChevronDown size={16} style={{ color: 'var(--color-text-muted)' }} />}
                  </div>
                </div>

                {/* Alternativas */}
                {expandida && questao.alternativas.length > 0 && (
                  <div style={{ marginTop: 'var(--spacing-md)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {questao.alternativas.map((alt, i) => {
                      const letra = getLetra(alt);
                      const selecionada = respostaUsuario === letra;
                      const correta = feedback && feedback.gabarito?.toUpperCase() === letra;
                      const errada = feedback && selecionada && !correta;

                      let bgColor = 'var(--color-bg-glass)';
                      let borderColor = 'var(--color-border)';
                      if (correta) { bgColor = 'rgba(16,185,129,0.1)'; borderColor = 'var(--color-accent-success)'; }
                      else if (errada) { bgColor = 'rgba(239,68,68,0.1)'; borderColor = 'var(--color-accent-danger)'; }
                      else if (selecionada) { bgColor = 'rgba(99,102,241,0.12)'; borderColor = 'var(--color-accent-primary-light)'; }

                      return (
                        <div key={i} onClick={() => handleSelectAlternativa(questao.id, letra)} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '10px 14px', borderRadius: 'var(--radius-sm)', border: `1px solid ${borderColor}`, background: bgColor, cursor: feedback ? 'default' : 'pointer', transition: 'all 0.15s' }}>
                          <span style={{ minWidth: '24px', height: '24px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: selecionada || correta ? borderColor : 'transparent', border: `1.5px solid ${borderColor}`, fontSize: '0.75rem', fontWeight: 700, color: selecionada || correta ? '#fff' : 'var(--color-text-secondary)', flexShrink: 0 }}>
                            {letra}
                          </span>
                          <span style={{ fontSize: '0.875rem', lineHeight: 1.5 }}>{alt.replace(/^[A-E]\)\s*/, '')}</span>
                          {correta && <CheckCircle size={16} style={{ color: 'var(--color-accent-success)', marginLeft: 'auto', flexShrink: 0 }} />}
                          {errada && <XCircle size={16} style={{ color: 'var(--color-accent-danger)', marginLeft: 'auto', flexShrink: 0 }} />}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Confirmar resposta / feedback */}
                {expandida && (
                  <div style={{ marginTop: 'var(--spacing-md)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--spacing-sm)' }}>
                    {feedback ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 14px', borderRadius: 'var(--radius-sm)', background: feedback.acertou ? 'rgba(16,185,129,0.08)' : feedback.acertou === false ? 'rgba(239,68,68,0.08)' : 'var(--color-bg-glass)', fontSize: '0.85rem', fontWeight: 600, color: feedback.acertou ? 'var(--color-accent-success)' : feedback.acertou === false ? 'var(--color-accent-danger)' : 'var(--color-text-muted)' }}>
                        {feedback.acertou ? <CheckCircle size={15} /> : feedback.acertou === false ? <XCircle size={15} /> : null}
                        {feedback.acertou ? 'Acertou!' : feedback.acertou === false ? `Errou! Gabarito: ${feedback.gabarito || 'N/D'}` : `Gabarito: ${feedback.gabarito || 'N/D'}`}
                      </div>
                    ) : <div />}
                    {!feedback && respostaUsuario && (
                      <button onClick={() => handleResponder(questao.id)} disabled={submitting[questao.id]} className="btn btn-primary" style={{ fontSize: '0.85rem' }}>
                        {submitting[questao.id] ? <Loader2 size={14} className="spin" /> : <CheckCircle size={14} />}
                        Confirmar
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
