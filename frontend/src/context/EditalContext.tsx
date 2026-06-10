import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { Edital } from '../types';
import api from '../services/api';

const STORAGE_KEY = 'destrinchei_edital_ativo';

interface EditalContextType {
  editalAtivo: Edital | null;
  editais: Edital[];
  loading: boolean;
  setEditalAtivo: (edital: Edital | null) => void;
  refreshEdital: () => Promise<void>;
  refreshEditais: () => Promise<void>;
}

const EditalContext = createContext<EditalContextType | undefined>(undefined);

export function EditalProvider({ children }: { children: ReactNode }) {
  const [editais, setEditais] = useState<Edital[]>([]);
  const [editalAtivo, setEditalAtivoState] = useState<Edital | null>(null);
  const [loading, setLoading] = useState(true);

  const setEditalAtivo = useCallback((edital: Edital | null) => {
    setEditalAtivoState(edital);
    if (edital) {
      localStorage.setItem(STORAGE_KEY, edital.id);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const refreshEditais = useCallback(async () => {
    try {
      const { data } = await api.get('/editais/');
      const list: Edital[] = data.results || data;
      setEditais(list);
    } catch (err) {
      console.error('Erro ao carregar editais:', err);
    }
  }, []);

  const refreshEdital = useCallback(async () => {
    if (!editalAtivo) return;
    try {
      const { data } = await api.get(`/editais/${editalAtivo.id}/`);
      setEditalAtivoState(data);
    } catch (err) {
      console.error('Erro ao atualizar edital ativo:', err);
    }
  }, [editalAtivo]);

  // Carregamento inicial
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/editais/');
        const list: Edital[] = data.results || data;
        setEditais(list);

        if (list.length === 0) return;

        // Restaurar o edital ativo salvo
        const savedId = localStorage.getItem(STORAGE_KEY);
        const found = savedId ? list.find((e) => e.id === savedId) : null;

        if (found) {
          // Busca detalhes completos do edital ativo
          try {
            const { data: detail } = await api.get(`/editais/${found.id}/`);
            setEditalAtivoState(detail);
          } catch {
            setEditalAtivoState(found);
          }
        } else {
          // Sem edital salvo: seleciona o primeiro processado, ou o primeiro da lista
          const primeiro = list.find((e) => e.status === 'concluido') || list[0];
          try {
            const { data: detail } = await api.get(`/editais/${primeiro.id}/`);
            setEditalAtivoState(detail);
            localStorage.setItem(STORAGE_KEY, primeiro.id);
          } catch {
            setEditalAtivoState(primeiro);
            localStorage.setItem(STORAGE_KEY, primeiro.id);
          }
        }
      } catch (err) {
        console.error('Erro na inicialização do EditalContext:', err);
      } finally {
        setLoading(false);
      }
    };

    init();
  }, []);

  return (
    <EditalContext.Provider
      value={{ editalAtivo, editais, loading, setEditalAtivo, refreshEdital, refreshEditais }}
    >
      {children}
    </EditalContext.Provider>
  );
}

export function useEdital() {
  const ctx = useContext(EditalContext);
  if (!ctx) throw new Error('useEdital must be used inside EditalProvider');
  return ctx;
}
