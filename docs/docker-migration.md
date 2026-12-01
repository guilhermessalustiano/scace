# Migração para a VPS ARM com Docker

Checklist para sair da VM atual (Nginx + PM2 + MariaDB no host) e ir para uma **VPS nova, arm64**, rodando tudo no Docker Compose. Na VPS, o **Caddy** roda como container e cuida do HTTPS sozinho: emite e renova o certificado Let's Encrypt e repassa o tráfego para o frontend. Não há Nginx nem Certbot no host.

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
- [ ] Liberar **80/TCP, 443/TCP e 443/UDP** (HTTP/3) no firewall do provedor da VPS (security group / security list), além do SSH. O Caddy precisa da porta 80 aberta para emitir o certificado.
- [ ] Firewall do host (opcional), com `ufw`:
  ```bash
  sudo ufw allow OpenSSH && sudo ufw enable
  ```
  Atenção: portas publicadas pelo Docker **ignoram o `ufw`**. Por isso o MySQL não é publicado e o frontend fica preso em `127.0.0.1` (`HTTP_PORT` abaixo). As portas 80 e 443 do Caddy ficam abertas de propósito.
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
  - `DOMAIN=scace.exemplo.com`
  - `ADMIN_*` pode ficar vazio (o banco importado já tem usuários).
  - **Não** defina `COMPOSE_PROFILES` ainda: o Caddy só deve subir depois que o DNS apontar para a VPS (passo 5 da virada). Antes disso, ele tentaria emitir o certificado e falharia.
- [ ] Construir as imagens **na própria VPS** (gera binários arm64 do Prisma e do bcrypt):
  ```bash
  docker compose build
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
4. [ ] **Apontar o DNS** (registro A/AAAA de `scace.exemplo.com`) para o IP da VPS. Espere até `dig +short scace.exemplo.com` mostrar o IP da VPS.
5. [ ] **Ativar o Caddy**: adicionar ao `.env`
   ```
   COMPOSE_PROFILES=caddy
   ```
   e subir:
   ```bash
   docker compose up -d
   docker compose logs -f caddy    # aguarde "certificate obtained successfully"
   ```
   Se o log mostrar `unrecognized global option: encode`, a variável `DOMAIN` está vazia no `.env`.
6. [ ] **Verificar** em `https://scace.exemplo.com`: login, rotas, veículos e agências. O acesso por `http://` é redirecionado para HTTPS automaticamente.

## Rollback

Se algo der errado depois da virada:

1. Voltar o DNS para o IP da `vm-antiga`.
2. Na `vm-antiga`: `pm2 start scace-backend`.
3. Na VPS: `docker compose down` (**sem `-v`**, para manter o banco novo e os certificados, e poder investigar).

Atenção: dados gravados na VPS depois da virada não existem no MariaDB da `vm-antiga`. Se for preciso, gere um dump na VPS (seção **Backup** do README) e importe na `vm-antiga`.

## Depois

- [ ] Configurar backup periódico do banco na VPS (seção **Backup** do README), guardando cópias fora da VPS.
- [ ] Voltar o TTL do DNS ao valor normal.
- [ ] Desligar a `vm-antiga` só depois de alguns dias estável e com um backup do banco novo.
- [ ] Apagar os dumps em `db/dump/` (contêm dados pessoais e hashes de senha), mantendo apenas os backups.

A renovação do certificado é automática. Os certificados ficam no volume `caddy_data`: não o apague, ou o Caddy terá de emitir tudo de novo (e o Let's Encrypt limita quantas emissões por semana são permitidas).
