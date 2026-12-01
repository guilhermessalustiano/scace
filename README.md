# SCACE - Sistema de Cálculo de Custo de Entrega

Sistema web desenvolvido com o objetivo de facilitar o cálculo de custos para entregadores que atuam em plataformas como Mercado Livre, Shopee, IFood, 99 e dentre outras. Permite gerenciar agências, veículos, usuários e rotas, além de permitir calcular o gasto de combust+ivel de cada rota realizada.

## Funcionalidades

- Controle de usuários
- Gerenciamento de veículos disponíveis
- Cadastro de agências de retirada de mercadorias
- Controle de rotas realizadas e não realizadas (canceladas mantêm valor, distância e custo, mas não contam como rotas feitas)
- Cálculo de custo de combustível por rota

## Tecnologias

| Camada     | Tecnologia                        |
|------------|-----------------------------------|
| Frontend   | React, Vite, Tailwind CSS v4, TanStack Table, Axios |
| Backend    | Node.js, Express, Prisma ORM, JWT, bcrypt |
| Banco      | MySQL / MariaDB                   |
| Produção   | Docker Compose (MySQL 8.4, Nginx, Caddy) ou Nginx + PM2 |

## Instalação com Docker (recomendado)

### Requisitos

- **Docker** com o plugin **Docker Compose** v2

### Configuração

```bash
git clone https://github.com/guilhermessalustiano/scace.git
cd scace
cp .env.example .env   # preencha senhas, JWT_SECRET e o admin inicial
```

Use apenas letras e números nas senhas do MySQL (elas entram na `DATABASE_URL`).

### Produção

```bash
docker compose up -d --build
```

- Sobe o MySQL 8.4, o backend e o frontend (Nginx) em `http://localhost` (porta definida por `HTTP_PORT`).
- Ao iniciar, o backend aplica as migrations (`prisma migrate deploy`) e, se não houver nenhum usuário, cria o admin definido em `ADMIN_*`.

### Papéis de acesso

| Papel | Pode |
|---|---|
| Visualizador | Consultar todas as telas (padrão para novos usuários) |
| Editor | Tudo do visualizador + cadastrar, editar e excluir rotas, custos, agências e veículos |
| Administrador | Tudo do editor + gerenciar usuários e seus papéis |

Usuários que já existiam antes da versão 1.1 viram administradores na migration. O sistema não permite rebaixar ou excluir o último administrador.
- Para HTTPS em um servidor com domínio, defina `DOMAIN` e `COMPOSE_PROFILES=caddy` no `.env`: o Caddy ocupa as portas 80 e 443 e emite o certificado Let's Encrypt automaticamente. Detalhes em [docs/docker-migration.md](docs/docker-migration.md).
- Os dados ficam no volume `db_data` e sobrevivem a `docker compose down`. **`docker compose down -v` apaga o banco.**

### Desenvolvimento

```bash
docker compose -f compose.yaml -f compose.dev.yaml up --build
```

| Serviço  | Endereço                |
|----------|-------------------------|
| Frontend | http://localhost:5173   |
| Backend  | http://localhost:3001   |
| MySQL    | localhost:3307          |

O código de `backend/` e `frontend/` é montado nos containers, com hot reload. Para criar uma migration:

```bash
docker compose exec backend npx prisma migrate dev --name nome_da_migration
```

Após alterar dependências (`package.json`), recrie os containers: `docker compose -f compose.yaml -f compose.dev.yaml up --build -V`.

### Importar um dump existente (MariaDB/MySQL)

```bash
scripts/import-dump.sh db/dump/scace_dump.sql
docker compose up -d
```

A pasta `db/dump/` é ignorada pelo git. Para migrar a produção atual para a VPS ARM, siga [docs/docker-migration.md](docs/docker-migration.md).

### Servidores ARM (arm64)

As imagens base (Node, MySQL, Nginx) são multi-arquitetura. Rode `docker compose build` na própria máquina ARM para que o Prisma e o bcrypt usem os binários arm64. Para gerar as imagens em outra arquitetura, use `docker buildx build --platform linux/arm64`.

### Backup

```bash
docker compose exec -T db sh -c 'MYSQL_PWD="$MYSQL_ROOT_PASSWORD" mysqldump -uroot --single-transaction "$MYSQL_DATABASE"' > db/dump/backup.sql
```

## Instalação manual (sem Docker)

### Requisitos:

- **Node.js** 18 ou superior (recomendado 24)
- **MariaDB** 10.6 ou superior (recomendado 10.11) OU MySQL 8 ou superior
- **Nginx** (para servir o frontend em produçao)
- **PM2** (para produção): `npm install -g pm2`

### Clonagem do repositório

```bash
git clone https://github.com/guilhermessalustiano/scace.git
cd scace
```

### Configuração do Backend

```bash
cd backend
npm install
cp .env.example .env   # edite com suas credenciais de banco e JWT_SECRET
npx prisma migrate deploy
npx prisma generate
npm start              # ou: pm2 start index.js --name scace-backend
```

### Configuração do Frontend

```bash
cd ../frontend
npm install
npm run build          # gera a pasta dist/
```

### Configuração do servidor web Nginx

Apontar para a pasta `frontend/dist` e fazer o proxy de `/api` para `http://localhost:3001`.
