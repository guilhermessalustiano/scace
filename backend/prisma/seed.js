// Cria o usuário administrador inicial a partir das variáveis ADMIN_*,
// somente se a tabela Usuario estiver vazia. Seguro para rodar várias vezes.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const prisma = new PrismaClient();

async function main() {
  const total = await prisma.usuario.count();
  if (total > 0) {
    console.log(`[seed] ${total} usuário(s) já existem; nada a fazer.`);
    return;
  }

  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.warn('[seed] Nenhum usuário no banco e ADMIN_USERNAME/ADMIN_EMAIL/ADMIN_PASSWORD não definidos; admin não criado.');
    return;
  }

  await prisma.usuario.create({
    data: {
      username: ADMIN_USERNAME,
      email: ADMIN_EMAIL,
      nome: process.env.ADMIN_NOME || 'Administrador',
      telefone: process.env.ADMIN_TELEFONE || '',
      senha_hash: await bcrypt.hash(ADMIN_PASSWORD, 10),
      papel: 'ADMIN',
    },
  });
  console.log(`[seed] Usuário admin "${ADMIN_USERNAME}" criado.`);
}

main()
  .catch((e) => {
    console.error('[seed] Erro:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
