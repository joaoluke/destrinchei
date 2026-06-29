export interface Edital {
  id: string;
  titulo: string;
  orgao: string;
  banca: string;
  arquivo_pdf?: string;
  texto_extraido: string;
  status: 'pendente' | 'processando' | 'concluido' | 'erro';
  resumo_ia: string;
  total_topicos?: number;
  total_datas?: number;
  progresso?: number;
  datas_importantes?: DataImportante[];
  topicos?: Topico[];
  cronogramas?: Cronograma[];
  criado_em: string;
  atualizado_em: string;
}

export interface DataImportante {
  id: string;
  edital: string;
  descricao: string;
  data: string | null;
  data_texto: string;
  criado_em: string;
}

export interface Topico {
  id: string;
  edital: string;
  disciplina: string;
  assunto: string;
  detalhes: string;
  prioridade: 'alta' | 'media' | 'baixa';
  peso: number;
  estudado: boolean;
  porcentagem_concluida: number;
  detalhes_concluidos: string[];
  total_questoes?: number;
  criado_em: string;
}

export interface Cronograma {
  id: string;
  edital: string;
  titulo: string;
  data_inicio: string;
  data_fim: string;
  horas_diarias: number;
  sessoes: SessaoEstudo[];
  progresso: number;
  criado_em: string;
}

export interface SessaoEstudo {
  id: string;
  cronograma: string;
  topico: string;
  topico_nome: string;
  topico_disciplina?: string;
  data: string;
  duracao_minutos: number;
  concluida: boolean;
  anotacoes: string;
  resumo: string;
  questoes_resolvidas: number;
  criado_em: string;
}

export interface Questao {
  id: string;
  topico: string;
  topico_nome: string;
  tipo: 'multipla_escolha' | 'certo_errado' | 'discursiva';
  dificuldade: 'facil' | 'medio' | 'dificil';
  enunciado: string;
  alternativas: string[];
  resposta_correta: string;
  explicacao: string;
  respondida: boolean;
  acertou: boolean | null;
  criado_em: string;
}

export interface QuestaoExterna {
  id: string;
  fonte: string;
  url_fonte: string;
  questao_id_externo: string;
  banca: string;
  disciplina: string;
  cargo: string;
  concurso: string;
  ano: number | null;
  tipo: 'multipla_escolha' | 'certo_errado';
  enunciado: string;
  alternativas: string[];
  gabarito: string;
  explicacao: string;
  respondida: boolean;
  acertou: boolean | null;
  status_scraping: 'pendente' | 'concluido' | 'erro';
  criado_em: string;
}

export interface ScrapingFiltros {
  discipline_ids: number[];
  examining_board_ids: number[];
  job_ids: number[];
}

export interface DashboardStats {
  editais: { total: number; processados: number };
  topicos: { total: number; estudados: number; progresso: number };
  questoes: { total: number; respondidas: number; acertadas: number; taxa_acerto: number };
}
