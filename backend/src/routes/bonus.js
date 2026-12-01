const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

// Valida e monta os dados do bônus a partir do corpo da requisição.
function montarDadosBonus(body) {
  const { data, descricao } = body;
  if (!data || !/^\d{4}-\d{2}-\d{2}$/.test(String(data).slice(0, 10))) {
    return { erro: 'Informe a data do bônus.' };
  }
  const valor = parseFloat(body.valor);
  if (!Number.isFinite(valor) || valor <= 0) {
    return { erro: 'O valor do bônus deve ser maior que zero.' };
  }
  const desc = String(descricao ?? '').trim();
  if (!desc) return { erro: 'Informe a descrição do bônus.' };
  if (desc.length > 191) return { erro: 'A descrição pode ter no máximo 191 caracteres.' };

  return {
    dados: {
      data: new Date(String(data).slice(0, 10)),
      valor: parseFloat(valor.toFixed(2)),
      descricao: desc,
    },
  };
}

// Listar todos (mais recentes primeiro)
router.get('/', async (req, res) => {
  try {
    const bonus = await prisma.bonus.findMany({ orderBy: [{ data: 'desc' }, { id: 'desc' }] });
    res.json(bonus);
  } catch (e) {
    res.status(500).json({ message: 'Erro ao buscar bônus.' });
  }
});

// Criar
router.post('/', async (req, res) => {
  const { dados, erro } = montarDadosBonus(req.body);
  if (erro) return res.status(400).json({ message: erro });
  try {
    const bonus = await prisma.bonus.create({ data: dados });
    res.status(201).json(bonus);
  } catch (e) {
    res.status(500).json({ message: 'Erro ao criar bônus.' });
  }
});

// Editar
router.put('/:id', async (req, res) => {
  const { dados, erro } = montarDadosBonus(req.body);
  if (erro) return res.status(400).json({ message: erro });
  try {
    const bonus = await prisma.bonus.update({ where: { id: Number(req.params.id) }, data: dados });
    res.json(bonus);
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Bônus não encontrado.' });
    res.status(500).json({ message: 'Erro ao atualizar bônus.' });
  }
});

// Excluir
router.delete('/:id', async (req, res) => {
  try {
    await prisma.bonus.delete({ where: { id: Number(req.params.id) } });
    res.json({ message: 'Bônus excluído com sucesso.' });
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Bônus não encontrado.' });
    res.status(500).json({ message: 'Erro ao excluir bônus.' });
  }
});

module.exports = router;
