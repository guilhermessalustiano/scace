const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const { temPapel } = require('../../middleware/papel');
const prisma = new PrismaClient();

const PAPEIS = ['VISUALIZADOR', 'EDITOR', 'ADMIN'];
const selectCompleto = { id: true, nome: true, email: true, username: true, telefone: true, papel: true };

// Impede que o sistema fique sem nenhum ADMIN.
async function eUltimoAdmin(id) {
  const alvo = await prisma.usuario.findUnique({ where: { id }, select: { papel: true } });
  if (!alvo || alvo.papel !== 'ADMIN') return false;
  const admins = await prisma.usuario.count({ where: { papel: 'ADMIN' } });
  return admins <= 1;
}

// Listar todos.
// ADMIN vê todos os dados; os demais papéis recebem só id e nome,
// que é o necessário para exibir o responsável nas telas de rotas e custos.
router.get('/', async (req, res) => {
  try {
    const select = temPapel(req.user, 'ADMIN') ? selectCompleto : { id: true, nome: true };
    const usuarios = await prisma.usuario.findMany({ select });
    res.json(usuarios);
  } catch (e) {
    res.status(500).json({ message: 'Erro ao buscar usuários.' });
  }
});

// Criar
router.post('/', async (req, res) => {
  const { nome, email, username, telefone, senha, papel } = req.body;
  if (papel !== undefined && !PAPEIS.includes(papel)) {
    return res.status(400).json({ message: 'Papel inválido.' });
  }
  try {
    const hash = await bcrypt.hash(senha, 10);
    const usuario = await prisma.usuario.create({
      data: { nome, email, username, telefone, senha_hash: hash, papel },
      select: selectCompleto,
    });
    res.status(201).json(usuario);
  } catch (e) {
    if (e.code === 'P2002') return res.status(409).json({ message: 'E-mail ou username já cadastrado.' });
    res.status(500).json({ message: 'Erro ao criar usuário.' });
  }
});

// Editar
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { nome, email, username, telefone, senha, papel } = req.body;
  if (papel !== undefined && !PAPEIS.includes(papel)) {
    return res.status(400).json({ message: 'Papel inválido.' });
  }
  try {
    if (papel !== undefined && papel !== 'ADMIN' && await eUltimoAdmin(id)) {
      return res.status(409).json({ message: 'Não é possível remover o papel do último administrador.' });
    }
    const data = { nome, email, username, telefone, papel };
    if (senha) data.senha_hash = await bcrypt.hash(senha, 10);
    const usuario = await prisma.usuario.update({
      where: { id },
      data,
      select: selectCompleto,
    });
    res.json(usuario);
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Usuário não encontrado.' });
    if (e.code === 'P2002') return res.status(409).json({ message: 'E-mail ou username já cadastrado.' });
    res.status(500).json({ message: 'Erro ao atualizar usuário.' });
  }
});

// Excluir
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  try {
    if (await eUltimoAdmin(id)) {
      return res.status(409).json({ message: 'Não é possível excluir o último administrador.' });
    }
    await prisma.usuario.delete({ where: { id } });
    res.json({ message: 'Usuário excluído com sucesso.' });
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Usuário não encontrado.' });
    if (e.code === 'P2003') return res.status(409).json({ message: 'Usuário vinculado a rotas e não pode ser excluído.' });
    res.status(500).json({ message: 'Erro ao excluir usuário.' });
  }
});

module.exports = router;
