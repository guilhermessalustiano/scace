-- Executado apenas na primeira inicialização do volume (desenvolvimento).
-- Banco shadow usado por `prisma migrate dev`.
CREATE DATABASE IF NOT EXISTS scace_shadow
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
