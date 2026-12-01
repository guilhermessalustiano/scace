# Migração para a VPS ARM com Docker

Checklist para sair da VM atual (Nginx + PM2 + MariaDB no host) e ir para uma **VPS nova, arm64**, rodando o Docker Compose. Na VPS, o Nginx do host fica na frente (HTTPS com Certbot) e repassa para o container em `127.0.0.1:8080`.

A VM antiga continua intacta até o fim, servindo de rollback.

Nomes usados abaixo (troque pelos seus):

| Nome           | Significado                                   |
|----------------|-----------------------------------------------|
| `vm-antiga`    | servidor atual (MariaDB, banco `ml`)          |
| `vps`          | VPS ARM nova                                  |
| `scace.exemplo.com` | domínio do sistema                       |

Indisponibilidade esperada: alguns minutos (passos 1 a 6 da virada), mais a propagação do DNS.

## 1. Preparar a VPS (sem indisponibilidade)

- [ ] Confirmar a arquitetura: `uname -m` deve mostrar `aarch64`.
- [ ] Instalar Docker e o plugin Compose pelo repositório oficial (https://docs.docker.com/engine/install/). Adicionar seu usuário ao grupo: `sudo usermod -aG docker $USER` e entrar de novo na sessão.
- [ ] Instalar Nginx e Certbot do host:
  ```bash
  sudo apt install -y nginx certbot python3-certbot-nginx
  ```
- [ ] Firewall: liberar só SSH, 80 e 443. Exemplo com `ufw`:
  ```bash
  sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
  ```
  Não publique a porta do MySQL: no `compose.yaml` de produção ela já não é exposta.
- [ ] Clonar o repositório e criar o `.env`:
  ```bash
  git clone https://github.com/guilhermessalustiano/scace.git
  cd scace
  cp .env.example .env
  ```
  Preencher:
  - `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`: senhas novas, só letras e números.
  - `JWT_SECRET`: **o mesmo valor** do `backend/.env` da `vm-antiga`, para manter as sessões.
  - `HTTP_PORT=127.0.0.1:8080`
  - `ADMIN_*` pode ficar vazio (o banco importado já tem usuários).
- [ ] Construir as imagens **na própria VPS** (gera binários arm64 do Prisma e do bcrypt):
  ```bash
  docker compose build
  ```
- [ ] Configurar o Nginx do host, em `/etc/nginx/sites-available/scace`:
  ```nginx
  server {
      listen 80;
      server_name scace.exemplo.com;

      location / {
          proxy_pass http://127.0.0.1:8080;
          proxy_set_header Host $host;
          proxy_set_header X-Real-IP $remote_addr;
          proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
          proxy_set_header X-Forwarded-Proto $scheme;
      }
  }
  ```
  ```bash
  sudo ln -s /etc/nginx/sites-available/scace /etc/nginx/sites-enabled/
  sudo rm -f /etc/nginx/sites-enabled/default
  sudo nginx -t && sudo systemctl reload nginx
  ```
- [ ] **Baixar o TTL do registro DNS** do domínio para 300 s, pelo menos um dia antes da virada.

## 2. Ensaio (sem indisponibilidade)

Testa o caminho inteiro com uma cópia dos dados, sem parar a `vm-antiga`.

- [ ] Na `vm-antiga`, gerar um dump (o banco atual se chama `ml`):
  ```bash
  mariadb-dump --single-transaction --default-character-set=utf8mb4 \
    --no-tablespaces --skip-add-locks ml > scace_dump.sql
  ```
- [ ] Copiar para a VPS:
  ```bash
  scp scace_dump.sql vps:~/scace/db/dump/
  ```
  (crie a pasta antes na VPS: `mkdir -p ~/scace/db/dump`)
- [ ] Na VPS, importar e subir:
  ```bash
  scripts/import-dump.sh db/dump/scace_dump.sql
  docker compose up -d
  docker compose ps          # db, backend e frontend "healthy"/"running"
  docker compose logs backend
  ```
  O log deve mostrar `No pending migrations to apply` e `[seed] N usuário(s) já existem`.
- [ ] Testar pelo navegador sem mexer no DNS, com um túnel SSH a partir da sua máquina:
  ```bash
  ssh -L 8080:127.0.0.1:8080 vps
  ```
  Abrir `http://localhost:8080`, fazer login e conferir rotas, veículos e agências.

Se algo falhar aqui, corrija com calma: a produção não foi afetada.

## 3. Virada

1. [ ] **Parar o backend da `vm-antiga`** para que ninguém grave no banco:
   ```bash
   pm2 stop scace-backend
   ```
2. [ ] **Gerar o dump final** (mesmo comando do ensaio) e **copiar** para a VPS com `scp`.
3. [ ] **Reimportar na VPS**, apagando os dados do ensaio:
   ```bash
   scripts/import-dump.sh --force db/dump/scace_dump.sql
   docker compose up -d
   ```
   Confira a contagem de linhas por tabela exibida no final.
4. [ ] **Verificar localmente na VPS**:
   ```bash
   curl -s http://127.0.0.1:8080/api/health   # {"status":"ok"}
   ```
5. [ ] **Apontar o DNS** (registro A/AAAA de `scace.exemplo.com`) para o IP da VPS. Acompanhe com `dig +short scace.exemplo.com`.
6. [ ] **Ativar o HTTPS** assim que o DNS resolver para a VPS:
   ```bash
   sudo certbot --nginx -d scace.exemplo.com --redirect
   ```
7. [ ] **Verificar** em `https://scace.exemplo.com`: login, rotas, veículos e agências.

## Rollback

Se algo der errado depois da virada:

1. Voltar o DNS para o IP da `vm-antiga`.
2. Na `vm-antiga`: `pm2 start scace-backend`.
3. Na VPS: `docker compose down` (**sem `-v`**, para manter o banco novo e poder investigar).

Atenção: dados gravados na VPS depois da virada não existem no MariaDB da `vm-antiga`. Se for preciso, gere um dump na VPS (seção **Backup** do README) e importe na `vm-antiga`.

## Depois

- [ ] Configurar backup periódico do banco na VPS (seção **Backup** do README), guardando cópias fora da VPS.
- [ ] Voltar o TTL do DNS ao valor normal.
- [ ] Desligar a `vm-antiga` só depois de alguns dias estável e com um backup do banco novo.
- [ ] Apagar os dumps em `db/dump/` (contêm dados pessoais e hashes de senha), mantendo apenas os backups.
