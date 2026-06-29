import { Routes, Route } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import { EditalProvider } from './context/EditalContext';
import DashboardPage from './pages/DashboardPage';
import EditaisPage from './pages/EditaisPage';
import EditalAtualPage from './pages/EditalAtualPage';
import TopicosPage from './pages/TopicosPage';
import CronogramaPage from './pages/CronogramaPage';
import QuestoesPage from './pages/QuestoesPage';
import BancoQuestoesPage from './pages/BancoQuestoesPage';
import ConfiguracoesPage from './pages/ConfiguracoesPage';

export default function App() {
  return (
    <EditalProvider>
      <div className="app-layout">
        <Sidebar />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/editais" element={<EditaisPage />} />
            <Route path="/edital-atual" element={<EditalAtualPage />} />
            <Route path="/topicos" element={<TopicosPage />} />
            <Route path="/cronograma" element={<CronogramaPage />} />
            <Route path="/questoes" element={<QuestoesPage />} />
            <Route path="/banco-questoes" element={<BancoQuestoesPage />} />
            <Route path="/configuracoes" element={<ConfiguracoesPage />} />
          </Routes>
        </main>
      </div>
    </EditalProvider>
  );
}
