-- Adiciona o papel (nível de acesso) do usuário.
-- Novos usuários entram como VISUALIZADOR; todos os usuários que já existem
-- viram ADMIN para ninguém perder acesso após a atualização.
ALTER TABLE `Usuario` ADD COLUMN `papel` ENUM('VISUALIZADOR', 'EDITOR', 'ADMIN') NOT NULL DEFAULT 'VISUALIZADOR';

UPDATE `Usuario` SET `papel` = 'ADMIN';
