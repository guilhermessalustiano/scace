-- Rotas passam a ter status. Todas as rotas existentes eram realizadas.
-- Rotas canceladas contam como não realizadas e não têm distância, consumo nem valor.
ALTER TABLE `Rota` ADD COLUMN `status` ENUM('REALIZADA', 'CANCELADA') NOT NULL DEFAULT 'REALIZADA',
    MODIFY `distancia_km` DOUBLE NULL,
    MODIFY `consumo_kml` DOUBLE NULL,
    MODIFY `valor` DOUBLE NULL;
