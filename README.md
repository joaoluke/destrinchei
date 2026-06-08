# 🎯 Destrinchei

**Plataforma inteligente para destrinchar editais de concursos públicos e organizar seus estudos com IA.**

## ✨ Funcionalidades

- 📄 **Upload de Editais** — Envie o PDF e a IA extrai tudo automaticamente
- 📚 **Extração de Tópicos** — Conteúdo programático organizado por disciplina e prioridade
- 📅 **Datas Importantes** — Todas as datas do concurso em um só lugar
- 📊 **Cronograma de Estudos** — Plano personalizado baseado na sua disponibilidade
- ❓ **Geração de Questões** — Questões no estilo da banca examinadora
- 📈 **Dashboard de Progresso** — Acompanhe sua evolução

## 🛠️ Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 18 + TypeScript + Vite |
| Backend | Python 3.12 + Django 5 + DRF |
| Banco de Dados | PostgreSQL 16 |
| Cache | Redis 7 |
| Infraestrutura | Docker + Docker Compose |
| IA | OpenAI / Google Gemini |

## 🚀 Quickstart

### Pré-requisitos
- Docker & Docker Compose
- Uma chave de API (OpenAI ou Google Gemini)

### Rodando o projeto

```bash
# 1. Clone o repositório
git clone <repo-url> destrinchei
cd destrinchei

# 2. Configure as variáveis de ambiente
cp .env.example .env
# Edite o .env e adicione sua AI_API_KEY

# 3. Suba os containers
docker compose up --build

# 4. Acesse
# Frontend: http://localhost:5173
# Backend API: http://localhost:8000/api/
# Django Admin: http://localhost:8000/admin/
```

### Criando superusuário (Admin)

```bash
docker compose exec backend python manage.py createsuperuser
```

## 📁 Estrutura do Projeto

```
destrinchei/
├── docker-compose.yml          # Orquestração dos serviços
├── .env.example                # Template de variáveis de ambiente
├── frontend/                   # React + TypeScript + Vite
│   ├── Dockerfile
│   ├── src/
│   │   ├── components/         # Componentes reutilizáveis
│   │   ├── pages/              # Páginas da aplicação
│   │   ├── services/           # Camada de API
│   │   ├── types/              # TypeScript interfaces
│   │   ├── App.tsx             # Componente raiz
│   │   └── index.css           # Design system
│   └── ...
└── backend/                    # Python + Django + DRF
    ├── Dockerfile
    ├── requirements.txt
    ├── manage.py
    ├── destrinchei/            # Configuração do Django
    │   ├── settings.py
    │   ├── urls.py
    │   └── wsgi.py
    └── editais/                # App principal
        ├── models.py           # Modelos de dados
        ├── views.py            # API endpoints
        ├── serializers.py      # Serialização DRF
        ├── ai_service.py       # Integração com IA
        ├── urls.py             # Rotas da API
        └── admin.py            # Admin do Django
```

## 📡 API Endpoints

| Método | Endpoint | Descrição |
|--------|----------|-----------|
| GET | `/api/health/` | Health check |
| GET | `/api/dashboard/stats/` | Estatísticas do dashboard |
| GET/POST | `/api/editais/` | Listar / Criar editais |
| GET/PUT/DELETE | `/api/editais/{id}/` | Detalhe / Editar / Excluir |
| POST | `/api/editais/{id}/processar/` | Processar com IA |
| POST | `/api/editais/{id}/gerar-questoes/` | Gerar questões |
| GET/POST | `/api/questoes/` | Listar / Criar questões |
| POST | `/api/questoes/{id}/responder/` | Responder questão |

## 📝 Licença

MIT
