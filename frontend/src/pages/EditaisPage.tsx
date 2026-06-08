import { useState, useEffect } from 'react';
import {
  Plus,
  Upload,
  FileText,
  Building2,
  GraduationCap,
  X,
  Sparkles,
  Loader2,
  Trash2,
} from 'lucide-react';
import type { Edital } from '../types';
import api from '../services/api';

export default function EditaisPage() {
  const [editais, setEditais] = useState<Edital[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [processing, setProcessing] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    titulo: '',
    orgao: '',
    banca: '',
  });
  const [outraBanca, setOutraBanca] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadEditais();
  }, []);

  const loadEditais = async () => {
    try {
      const { data } = await api.get('/editais/');
      setEditais(data.results || data);
    } catch {
      setEditais([]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!formData.titulo) return;
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('titulo', formData.titulo);
      fd.append('orgao', formData.orgao);
      const bancaFinal = formData.banca === 'Outra' ? outraBanca : formData.banca;
      fd.append('banca', bancaFinal);
      if (selectedFile) {
        fd.append('arquivo_pdf', selectedFile);
      }

      await api.post('/editais/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      setShowModal(false);
      setFormData({ titulo: '', orgao: '', banca: '' });
      setOutraBanca('');
      setSelectedFile(null);
      loadEditais();
    } catch (err) {
      console.error('Erro ao criar edital:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleProcessar = async (id: string) => {
    setProcessing(id);
    try {
      const savedConfig = localStorage.getItem('destrinchei_config');
      let aiConfig = {};
      if (savedConfig) {
        try {
          aiConfig = JSON.parse(savedConfig);
        } catch (e) {
          console.error('Error parsing config:', e);
        }
      }
      await api.post(`/editais/${id}/processar/`, aiConfig);
      loadEditais();
    } catch (err) {
      console.error('Erro ao processar:', err);
    } finally {
      setProcessing(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Deseja realmente excluir este edital?')) return;
    try {
      await api.delete(`/editais/${id}/`);
      loadEditais();
    } catch (err) {
      console.error('Erro ao excluir:', err);
    }
  };

  if (loading) {
    return (
      <div className="loading-state">
        <div className="spinner" />
        <span>Carregando editais...</span>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header page-header-actions">
        <div>
          <h1>Meus Editais</h1>
          <p>Gerencie seus editais de concursos</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus size={18} />
          Novo Edital
        </button>
      </div>

      {editais.length === 0 ? (
        <div className="glass-card hero-section">
          <div className="hero-content">
            <div className="hero-icon">
              <FileText size={36} color="white" />
            </div>
            <h2 className="hero-title">Nenhum edital cadastrado</h2>
            <p className="hero-subtitle">
              Comece adicionando seu primeiro edital. Você pode enviar o PDF e
              deixar a IA destrinchar tudo para você.
            </p>
            <button
              className="btn btn-primary btn-lg"
              onClick={() => setShowModal(true)}
            >
              <Upload size={18} />
              Adicionar Edital
            </button>
          </div>
        </div>
      ) : (
        <div className="editais-grid">
          {editais.map((edital) => (
            <div key={edital.id} className="glass-card edital-card">
              <div className="edital-card-header">
                <h3 className="edital-card-title">{edital.titulo}</h3>
                <span className={`edital-status ${edital.status}`}>
                  <span className="edital-status-dot" />
                  {edital.status}
                </span>
              </div>

              <div className="edital-card-meta">
                {edital.orgao && (
                  <div className="edital-card-meta-item">
                    <Building2 size={14} />
                    <strong>{edital.orgao}</strong>
                  </div>
                )}
                {edital.banca && (
                  <div className="edital-card-meta-item">
                    <GraduationCap size={14} />
                    <strong>{edital.banca}</strong>
                  </div>
                )}
              </div>

              <div className="edital-card-meta">
                <div className="edital-card-meta-item">
                  📚 <strong>{edital.total_topicos || 0}</strong> tópicos
                </div>
                <div className="edital-card-meta-item">
                  📅 <strong>{edital.total_datas || 0}</strong> datas
                </div>
              </div>

              <div className="edital-card-footer">
                <div className="progress-bar-container">
                  <div className="progress-bar-label">
                    <span>Progresso</span>
                    <span>{edital.progresso || 0}%</span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-bar-fill"
                      style={{ width: `${edital.progresso || 0}%` }}
                    />
                  </div>
                </div>

                <div className="flex gap-sm">
                  {edital.status === 'pendente' && (
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => handleProcessar(edital.id)}
                      disabled={processing === edital.id}
                    >
                      {processing === edital.id ? (
                        <Loader2 size={14} className="spinner" />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      Processar
                    </button>
                  )}
                  <button
                    className="btn btn-ghost"
                    onClick={() => handleDelete(edital.id)}
                    title="Excluir"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal - Novo Edital */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Novo Edital</h2>
              <button className="btn btn-ghost" onClick={() => setShowModal(false)}>
                <X size={20} />
              </button>
            </div>

            <div className="modal-body">
              <div className="form-group">
                <label className="form-label">Título do Concurso *</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ex: Concurso TRF 2ª Região - Analista Judiciário"
                  value={formData.titulo}
                  onChange={(e) =>
                    setFormData({ ...formData, titulo: e.target.value })
                  }
                />
              </div>

              <div className="form-group">
                <label className="form-label">Órgão</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Ex: TRF 2ª Região"
                  value={formData.orgao}
                  onChange={(e) =>
                    setFormData({ ...formData, orgao: e.target.value })
                  }
                />
              </div>

               <div className="form-group">
                <label className="form-label">Banca Examinadora</label>
                <select
                  className="form-select"
                  value={formData.banca}
                  onChange={(e) =>
                    setFormData({ ...formData, banca: e.target.value })
                  }
                >
                  <option value="">Selecione a banca</option>
                  <option value="CESPE/CEBRASPE">CESPE / CEBRASPE</option>
                  <option value="FCC">FCC</option>
                  <option value="FGV">FGV</option>
                  <option value="VUNESP">VUNESP</option>
                  <option value="IBFC">IBFC</option>
                  <option value="CESGRANRIO">CESGRANRIO</option>
                  <option value="AOCP">AOCP</option>
                  <option value="Quadrix">Quadrix</option>
                  <option value="IADES">IADES</option>
                  <option value="Outra">Outra</option>
                </select>
              </div>

              {formData.banca === 'Outra' && (
                <div className="form-group">
                  <label className="form-label">Nome da Banca Examinadora</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Escreva o nome da banca"
                    value={outraBanca}
                    onChange={(e) => setOutraBanca(e.target.value)}
                  />
                </div>
              )}

              <div className="form-group">
                <label className="form-label">PDF do Edital</label>
                <div className="file-upload">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={(e) =>
                      setSelectedFile(e.target.files?.[0] || null)
                    }
                  />
                  <div className="file-upload-icon">
                    <Upload size={32} />
                  </div>
                  <div className="file-upload-text">
                    {selectedFile
                      ? selectedFile.name
                      : 'Clique ou arraste o PDF do edital aqui'}
                  </div>
                  <div className="file-upload-hint">
                    Formato aceito: PDF (máximo 20MB)
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="btn btn-secondary"
                onClick={() => setShowModal(false)}
              >
                Cancelar
              </button>
              <button
                className="btn btn-primary"
                onClick={handleSubmit}
                disabled={!formData.titulo || submitting}
              >
                {submitting ? (
                  <>
                    <div className="spinner" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Plus size={18} />
                    Criar Edital
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
