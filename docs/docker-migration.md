# Migração do servidor de produção para Docker

Checklist para trocar a instalação atual (Nginx + PM2 + MariaDB no host) pelo Docker Compose, no mesmo servidor. O Nginx do host continua na frente (e é onde o HTTPS será configurado depois), repassando para o container em `127.0.0.1:8080`.

Tempo de indisponibilidade esperado: alguns minutos (entre os passos 1 e 7).

## Antes (sem indisponibilidade)

- [ ] Instalar Docker e o plugin Compose no servidor.
- [ ] Atualizar o repositório no servidor (`git pull`) com os arquivos do Docker.
- [ ] Criar o `.env` na raiz: `cp .env.example .env` e preencher:
  - `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`: senhas novas, só letras e números.
  - `JWT_SECRET`: **o mesmo valor** de `backend/.env` atual, para manter as sessões.
  - `HTTP_PORT=127.0.0.1:8080`
  - `ADMIN_*` pode ficar vazio (o banco importado já tem usuários).
- [ ] Construir as imagens antecipadamente: `docker compose build`.

## Migração

1. [ ] **Parar o backend atual** para que ninguém grave no banco:
   ```bash
   pm2 stop scace-backend
   ```
2. [ ] **Gerar o dump** (o banco atual se chama `ml`):
   ```bash
   mariadb-dump --single-transaction --default-character-set=utf8mb4 \
     --no-tablespaces --skip-add-locks ml > scace_dump.sql
   ```
3. [ ] **Mover o dump** para a pasta ignorada pelo git:
   ```bash
   mkdir -p db/dump && mv scace_dump.sql db/dump/
   ```
4. [ ] **Importar** no MySQL do container:
   ```bash
   scripts/import-dump.sh db/dump/scace_dump.sql
   ```
   Confira a contagem de linhas por tabela exibida no final.
5. [ ] **Subir tudo**:
   ```bash
   docker compose up -d
   docker compose ps          # db, backend e frontend "healthy"/"running"
   docker compose logs backend
   ```
   O log deve mostrar `No pending migrations to apply` e `[seed] N usuário(s) já existem`.
6. [ ] **Apontar o Nginx do host** para o container. No `server` do SCACE, troque o `root` do `frontend/dist` e o `location /api` por:
   ```nginx
   location / {
       proxy_pass http://127.0.0.1:8080;
       proxy_set_header Host $host;
       proxy_set_header X-Real-IP $remote_addr;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```
   ```bash
   sudo nginx -t && sudo systemctl reload nginx
   ```
7. [ ] **Verificar**:
   ```bash
   curl -s http://127.0.0.1:8080/api/health   # {"status":"ok"}
   ```
   Fazer login pelo navegador e conferir rotas, veículos e agências.
8. [ ] **Desativar o legado, sem apagar** (mantido para rollback):
   ```bash
   pm2 delete scace-backend && pm2 save
   sudo systemctl disable --now mariadb
   ```

## Rollback

Se algo der errado após o passo 6:

```bash
docker compose down            # NÃO use -v: mantém o volume do banco novo
sudo systemctl enable --now mariadb
cd backend && pm2 start src/index.js --name scace-backend
```

Restaure a configuração anterior do Nginx do host e recarregue (`sudo nginx -t && sudo systemctl reload nginx`).

Atenção: dados gravados no MySQL do container depois da migração não existem no MariaDB antigo.

## Depois

- Remover o MariaDB do host só depois de alguns dias estável, e após um backup do banco novo (ver seção **Backup** do README).
- HTTPS: configurar no Nginx do host (ex.: Certbot); nenhuma mudança é necessária nos containers.
