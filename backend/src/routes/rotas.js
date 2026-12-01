const express = require('express');
const router = express.Router();
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
 
const includeUsuario = {
  usuario: { select: { id: true, nome: true, username: true } },
  agencia: true,
  veiculo: true,
};

const STATUS_VALIDOS = ['REALIZADA', 'CANCELADA'];

const numeroOuNulo = (v) => {
  if (v === undefined || v === null || v === '') return null;
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
};

// Monta os dados da rota a partir do corpo da requisição.
// Rota realizada exige distância, consumo e valor; rota cancelada não tem
// essas métricas (ficam nulas) e não entra no faturamento nem nos custos.
function montarDadosRota(body) {
  const { fk_usuario, fk_agencia, veiculo_placa, dia, hora_marcada, hora_inicio, hora_fim } = body;
  const status = body.status ?? 'REALIZADA';
  if (!STATUS_VALIDOS.includes(status)) {
    return { erro: 'Status inválido. Use REALIZADA ou CANCELADA.' };
  }

  const dados = {
    fk_usuario: Number(fk_usuario),
    fk_agencia: Number(fk_agencia),
    veiculo_placa,
    dia: new Date(dia),
    hora_marcada: hora_marcada ?? '',
    hora_inicio: hora_inicio ?? '',
    hora_fim: hora_fim ?? '',
    status,
    distancia_km: null,
    consumo_kml: null,
    valor: null,
  };

  if (status === 'REALIZADA') {
    const distancia_km = numeroOuNulo(body.distancia_km);
    const consumo_kml = numeroOuNulo(body.consumo_kml);
    const valor = numeroOuNulo(body.valor);
    if ([distancia_km, consumo_kml, valor].some((n) => n === null || Number.isNaN(n))) {
      return { erro: 'Rota realizada precisa de distância, consumo e valor.' };
    }
    if (consumo_kml <= 0) return { erro: 'O consumo (km/l) deve ser maior que zero.' };
    Object.assign(dados, { distancia_km, consumo_kml, valor });
  } else {
    // Cancelada: sem horário de início/fim
    dados.hora_inicio = '';
    dados.hora_fim = '';
  }

  return { dados };
}

// Listar todas
router.get('/', async (req, res) => {
  try {
    
    const rotas = await prisma.rota.findMany({
      include: includeUsuario,
    });
    res.json(rotas);
  } catch (e) {
    res.status(500).json({ message: 'Erro ao buscar rotas.' });
  }
});
 
// Buscar por ID
router.get('/:id', async (req, res) => {
  try {
    const rota = await prisma.rota.findUnique({
      where: { id: Number(req.params.id) },
      include: includeUsuario,
    });
    if (!rota) return res.status(404).json({ message: 'Rota não encontrada.' });
    res.json(rota);
  } catch (e) {
    res.status(500).json({ message: 'Erro ao buscar rota.' });
  }
});
 
// Criar
router.post('/', async (req, res) => {
  const { dados, erro } = montarDadosRota(req.body);
  if (erro) return res.status(400).json({ message: erro });
  try {
    const rota = await prisma.rota.create({ data: dados });
    res.status(201).json(rota);
  } catch (e) {
    if (e.code === 'P2003') return res.status(409).json({ message: 'Usuário, agência ou veículo não encontrado.' });
    res.status(500).json({ message: 'Erro ao criar rota.' });
  }
});
 
// Editar
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { dados, erro } = montarDadosRota(req.body);
  if (erro) return res.status(400).json({ message: erro });
  try {
    const operacoes = [];
    // Rota cancelada não tem custo de combustível: remove o custo já calculado
    if (dados.status === 'CANCELADA') {
      operacoes.push(prisma.custo.deleteMany({ where: { fk_rota: id } }));
    }
    operacoes.push(prisma.rota.update({ where: { id }, data: dados }));
    const resultado = await prisma.$transaction(operacoes);
    res.json(resultado[resultado.length - 1]);
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Rota não encontrada.' });
    if (e.code === 'P2003') return res.status(409).json({ message: 'Usuário, agência ou veículo não encontrado.' });
    res.status(500).json({ message: 'Erro ao atualizar rota.' });
  }
});
 
// Excluir
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  try {
    // Remove custo vinculado antes (FK constraint)
    await prisma.custo.deleteMany({ where: { fk_rota: id } });
    await prisma.rota.delete({ where: { id } });
    res.json({ message: 'Rota excluída com sucesso.' });
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Rota não encontrada.' });
    res.status(500).json({ message: 'Erro ao excluir rota.' });
  }
});
 
module.exports = router;