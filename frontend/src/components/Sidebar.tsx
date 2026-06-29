import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  CalendarDays,
  HelpCircle,
  Settings,
  Sparkles,
  ChevronDown,
  BookMarked,
  AlertCircle,
  Database,
} from 'lucide-react';
import { useEdital } from '../context/EditalContext';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/editais', icon: FileText, label: 'Meus Editais' },
  { to: '/edital-atual', icon: BookMarked, label: 'Edital Atual' },
  { to: '/topicos', icon: BookOpen, label: 'Tópicos de Estudo' },
  { to: '/cronograma', icon: CalendarDays, label: 'Cronograma' },
  { to: '/questoes', icon: HelpCircle, label: 'Questões' },
  { to: '/banco-questoes', icon: Database, label: 'Banco Externo' },
];

export default function Sidebar() {
  const { editalAtivo, editais, setEditalAtivo, loading } = useEdital();

  const handleEditalChange = async (editalId: string) => {
    const found = editais.find((e) => e.id === editalId);
    if (!found) return;
    // Buscar detalhes completos
    try {
      const { data } = await import('../services/api').then(m => m.default.get(`/editais/${editalId}/`));
      setEditalAtivo(data);
    } catch {
      setEditalAtivo(found);
    }
  };

  const statusColors: Record<string, string> = {
    concluido: '#10b981',
    pendente: '#f59e0b',
    processando: '#06b6d4',
    erro: '#ef4444',
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">
            <Sparkles size={22} />
          </div>
          <span className="sidebar-logo-text">Destrinchei</span>
        </div>
      </div>

      {/* Seletor de Edital Ativo */}
      <div style={{
        padding: '0 var(--spacing-md) var(--spacing-md)',
        borderBottom: '1px solid var(--color-border)',
        marginBottom: 'var(--spacing-md)',
      }}>
        <span style={{
          display: 'block',
          fontSize: '0.7rem',
          fontWeight: 700,
          textTransform: 'uppercase',
          letterSpacing: '0.6px',
          color: 'var(--color-text-muted)',
          marginBottom: 'var(--spacing-sm)',
        }}>
          Concurso Ativo
        </span>

        {loading ? (
          <div style={{ height: '36px', background: 'var(--color-bg-glass)', borderRadius: 'var(--radius-sm)' }} className="skeleton" />
        ) : editais.length === 0 ? (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px',
            background: 'rgba(245,158,11,0.08)',
            border: '1px solid rgba(245,158,11,0.2)',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.78rem',
            color: 'var(--color-accent-warning)',
          }}>
            <AlertCircle size={14} />
            <span>Nenhum edital</span>
          </div>
        ) : (
          <div style={{ position: 'relative' }}>
            <select
              value={editalAtivo?.id ?? ''}
              onChange={(e) => handleEditalChange(e.target.value)}
              style={{
                width: '100%',
                padding: '8px 28px 8px 10px',
                background: 'rgba(99,102,241,0.08)',
                border: '1px solid rgba(99,102,241,0.3)',
                borderRadius: 'var(--radius-sm)',
                color: 'var(--color-text-primary)',
                fontSize: '0.82rem',
                fontWeight: 700,
                fontFamily: 'var(--font-family)',
                cursor: 'pointer',
                appearance: 'none',
                WebkitAppearance: 'none',
              }}
            >
              {editais.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.titulo}
                </option>
              ))}
            </select>
            <ChevronDown size={14} style={{
              position: 'absolute',
              right: '8px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--color-accent-primary-light)',
              pointerEvents: 'none',
            }} />
          </div>
        )}

        {editalAtivo && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            marginTop: '6px',
            fontSize: '0.72rem',
            color: 'var(--color-text-muted)',
          }}>
            <span style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              background: statusColors[editalAtivo.status] ?? 'var(--color-text-muted)',
              flexShrink: 0,
            }} />
            <span style={{ fontWeight: 600 }}>{editalAtivo.banca}</span>
            <span>·</span>
            <span>{editalAtivo.orgao}</span>
          </div>
        )}
      </div>

      <nav className="sidebar-nav">
        <span className="nav-section-label">Principal</span>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
          >
            <item.icon className="nav-icon" size={20} />
            <span>{item.label}</span>
          </NavLink>
        ))}

        <span className="nav-section-label" style={{ marginTop: 'auto' }}>
          Sistema
        </span>
        <NavLink
          to="/configuracoes"
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Settings className="nav-icon" size={20} />
          <span>Configurações</span>
        </NavLink>
      </nav>
    </aside>
  );
}
