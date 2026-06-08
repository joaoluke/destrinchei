import { useState, useEffect } from 'react';
import {
  FileText,
  BookOpen,
  HelpCircle,
  TrendingUp,
  Upload,
  Sparkles,
  ArrowRight,
  Target,
} from 'lucide-react';
import type { DashboardStats } from '../types';
import api from '../services/api';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    try {
      const { data } = await api.get('/dashboard/stats/');
      setStats(data);
    } catch {
      // API might not be available yet, use defaults
      setStats({
        editais: { total: 0, processados: 0 },
        topicos: { total: 0, estudados: 0, progresso: 0 },
        questoes: { total: 0, respondidas: 0, acertadas: 0, taxa_acerto: 0 },
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando dashboard...</span>
      </div>
    );
  }

  const hasData = stats && stats.editais.total > 0;

  return (
    <div>
      <div className="page-header">
        <h1>Dashboard</h1>
        <p>Visão geral da sua jornada de estudos</p>
      </div>

      {/* Stats Grid */}
      <div className="stats-grid">
        <div className="glass-card stat-card purple">
          <div className="stat-card-header">
            <div>
              <div className="stat-card-label">Editais</div>
              <div className="stat-card-value">{stats?.editais.total || 0}</div>
              <div className="stat-card-sub">
                {stats?.editais.processados || 0} processados
              </div>
            </div>
            <div className="stat-card-icon">
              <FileText size={22} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card cyan">
          <div className="stat-card-header">
            <div>
              <div className="stat-card-label">Tópicos</div>
              <div className="stat-card-value">{stats?.topicos.total || 0}</div>
              <div className="stat-card-sub">
                {stats?.topicos.estudados || 0} estudados
              </div>
            </div>
            <div className="stat-card-icon">
              <BookOpen size={22} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card green">
          <div className="stat-card-header">
            <div>
              <div className="stat-card-label">Questões</div>
              <div className="stat-card-value">
                {stats?.questoes.respondidas || 0}
              </div>
              <div className="stat-card-sub">
                de {stats?.questoes.total || 0} geradas
              </div>
            </div>
            <div className="stat-card-icon">
              <HelpCircle size={22} />
            </div>
          </div>
        </div>

        <div className="glass-card stat-card warm">
          <div className="stat-card-header">
            <div>
              <div className="stat-card-label">Taxa de Acerto</div>
              <div className="stat-card-value">
                {stats?.questoes.taxa_acerto || 0}%
              </div>
              <div className="stat-card-sub">
                {stats?.questoes.acertadas || 0} acertos
              </div>
            </div>
            <div className="stat-card-icon">
              <TrendingUp size={22} />
            </div>
          </div>
        </div>
      </div>

      {/* Progress bar */}
      {hasData && (
        <div className="glass-card mb-lg">
          <div className="flex items-center justify-between mb-md">
            <div>
              <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>
                Progresso Geral
              </h3>
              <p
                className="text-muted"
                style={{ fontSize: '0.85rem', marginTop: '4px' }}
              >
                Seu avanço nos tópicos de estudo
              </p>
            </div>
            <span className="text-accent" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
              {stats?.topicos.progresso || 0}%
            </span>
          </div>
          <div className="progress-bar" style={{ height: '10px' }}>
            <div
              className="progress-bar-fill"
              style={{ width: `${stats?.topicos.progresso || 0}%` }}
            />
          </div>
        </div>
      )}

      {/* Empty / Welcome State */}
      {!hasData && (
        <div className="glass-card hero-section">
          <div className="hero-content">
            <div className="hero-icon">
              <Sparkles size={36} color="white" />
            </div>
            <h2 className="hero-title">Bem-vindo ao Destrinchei!</h2>
            <p className="hero-subtitle">
              Sua plataforma inteligente para destrinchar editais de concursos.
              Comece enviando um edital e deixe a IA fazer o trabalho pesado por
              você.
            </p>
            <div className="flex items-center justify-between gap-md" style={{ justifyContent: 'center' }}>
              <a href="/editais" className="btn btn-primary btn-lg">
                <Upload size={18} />
                Enviar meu primeiro edital
                <ArrowRight size={18} />
              </a>
            </div>

            <div
              className="stats-grid"
              style={{ marginTop: '3rem', maxWidth: '700px', margin: '3rem auto 0' }}
            >
              <div className="glass-card" style={{ textAlign: 'left' }}>
                <Target
                  size={28}
                  style={{ color: 'var(--color-accent-primary-light)', marginBottom: '0.75rem' }}
                />
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                  Destrinche o Edital
                </h4>
                <p className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
                  Envie o PDF e a IA extrai todos os tópicos, datas e o conteúdo
                  programático automaticamente.
                </p>
              </div>

              <div className="glass-card" style={{ textAlign: 'left' }}>
                <BookOpen
                  size={28}
                  style={{ color: 'var(--color-accent-secondary)', marginBottom: '0.75rem' }}
                />
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                  Estude com Foco
                </h4>
                <p className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
                  Cronograma personalizado, busca de conteúdo e questões no
                  estilo da banca examinadora.
                </p>
              </div>

              <div className="glass-card" style={{ textAlign: 'left' }}>
                <TrendingUp
                  size={28}
                  style={{ color: 'var(--color-accent-success)', marginBottom: '0.75rem' }}
                />
                <h4 style={{ fontSize: '0.95rem', fontWeight: 700, marginBottom: '0.5rem' }}>
                  Acompanhe seu Progresso
                </h4>
                <p className="text-muted" style={{ fontSize: '0.82rem', lineHeight: 1.6 }}>
                  Dashboard completo com métricas de estudo, taxa de acerto e
                  evolução ao longo do tempo.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
