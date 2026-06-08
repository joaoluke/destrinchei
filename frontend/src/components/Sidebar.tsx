import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  BookOpen,
  CalendarDays,
  HelpCircle,
  Settings,
  Sparkles,
} from 'lucide-react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/editais', icon: FileText, label: 'Meus Editais' },
  { to: '/topicos', icon: BookOpen, label: 'Tópicos de Estudo' },
  { to: '/cronograma', icon: CalendarDays, label: 'Cronograma' },
  { to: '/questoes', icon: HelpCircle, label: 'Questões' },
];

export default function Sidebar() {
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

      <nav className="sidebar-nav">
        <span className="nav-section-label">Principal</span>
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              `nav-item ${isActive ? 'active' : ''}`
            }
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
          className={({ isActive }) =>
            `nav-item ${isActive ? 'active' : ''}`
          }
        >
          <Settings className="nav-icon" size={20} />
          <span>Configurações</span>
        </NavLink>
      </nav>
    </aside>
  );
}
