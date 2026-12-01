-- Rotas passam a ter status. Todas as rotas existentes eram realizadas.
-- Rota cancelada (não realizada) mantém valor, distância, consumo e custo
-- (houve deslocamento até a agência), mas não tem hora de início/fim.
ALTER TABLE `Rota` ADD COLUMN `status` ENUM('REALIZADA', 'CANCELADA') NOT NULL DEFAULT 'REALIZADA';
