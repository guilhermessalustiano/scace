-- Pontuação inserida pelo usuário em cada rota realizada, somada por mês no dashboard.
-- Rotas existentes (e rotas canceladas) ficam com 0.
ALTER TABLE `Rota` ADD COLUMN `pontuacao` INTEGER NOT NULL DEFAULT 0;
