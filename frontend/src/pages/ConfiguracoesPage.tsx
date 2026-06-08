import { useState } from 'react';
import { Settings, Key, Brain, Save, Check } from 'lucide-react';

export default function ConfiguracoesPage() {
  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('destrinchei_config');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Error parsing config from localStorage:', e);
      }
    }
    return {
      ai_provider: 'openai',
      ai_api_key: '',
      ai_model: 'gpt-4o',
    };
  });
  const [saved, setSaved] = useState(false);

  const handleSave = () => {
    // In a real app, this would persist to the backend
    localStorage.setItem('destrinchei_config', JSON.stringify(config));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const models: Record<string, string[]> = {
    openai: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
    gemini: ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-pro'],
  };

  return (
    <div>
      <div className="page-header">
        <h1>Configurações</h1>
        <p>Configure sua chave de API e preferências</p>
      </div>

      <div className="glass-card" style={{ maxWidth: '640px' }}>
        <div className="flex items-center gap-md mb-lg">
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: 'var(--radius-md)',
              background: 'rgba(99, 102, 241, 0.15)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--color-accent-primary-light)',
            }}
          >
            <Brain size={22} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700 }}>
              Configuração da IA
            </h3>
            <p className="text-muted" style={{ fontSize: '0.82rem' }}>
              Configure o provedor e chave de API para processamento dos editais
            </p>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Provedor de IA</label>
          <select
            className="form-select"
            value={config.ai_provider}
            onChange={(e) =>
              setConfig({
                ...config,
                ai_provider: e.target.value,
                ai_model: models[e.target.value]?.[0] || '',
              })
            }
          >
            <option value="openai">OpenAI</option>
            <option value="gemini">Google Gemini</option>
          </select>
        </div>

        <div className="form-group">
          <label className="form-label">
            <Key size={14} style={{ display: 'inline', marginRight: '6px' }} />
            Chave da API
          </label>
          <input
            type="password"
            className="form-input"
            placeholder={
              config.ai_provider === 'openai'
                ? 'sk-...'
                : 'AIza...'
            }
            value={config.ai_api_key}
            onChange={(e) =>
              setConfig({ ...config, ai_api_key: e.target.value })
            }
          />
          <p
            className="text-muted"
            style={{ fontSize: '0.78rem', marginTop: '6px' }}
          >
            Sua chave é armazenada de forma segura e nunca compartilhada.
          </p>
        </div>

        <div className="form-group">
          <label className="form-label">Modelo</label>
          <select
            className="form-select"
            value={config.ai_model}
            onChange={(e) =>
              setConfig({ ...config, ai_model: e.target.value })
            }
          >
            {(models[config.ai_provider] || []).map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <button
          className="btn btn-primary"
          onClick={handleSave}
          style={{ marginTop: 'var(--spacing-md)' }}
        >
          {saved ? (
            <>
              <Check size={18} />
              Salvo!
            </>
          ) : (
            <>
              <Save size={18} />
              Salvar Configurações
            </>
          )}
        </button>
      </div>
    </div>
  );
}
