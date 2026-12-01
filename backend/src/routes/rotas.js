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
// Rota cancelada (não realizada) mantém valor, distância e consumo, pois
// houve deslocamento até a agência e pode haver um valor menor que o habitual.
// Só não tem hora de início e fim, já que não chegou a ser iniciada,
// nem pontuação, que é exclusiva de rotas realizadas.
function montarDadosRota(body) {
  const { fk_usuario, fk_agencia, veiculo_placa, dia, hora_marcada, hora_inicio, hora_fim } = body;
  const status = body.status ?? 'REALIZADA';
  if (!STATUS_VALIDOS.includes(status)) {
    return { erro: 'Status inválido. Use REALIZADA ou CANCELADA.' };
  }

  const distancia_km = numeroOuNulo(body.distancia_km);
  const consumo_kml = numeroOuNulo(body.consumo_kml);
  const valor = numeroOuNulo(body.valor);
  if ([distancia_km, consumo_kml, valor].some((n) => n === null || Number.isNaN(n))) {
    return { erro: 'Informe distância, consumo e valor.' };
  }
  if (consumo_kml <= 0) return { erro: 'O consumo (km/l) deve ser maior que zero.' };

  const cancelada = status === 'CANCELADA';

  // Pontuação só existe em rota realizada. Vazia conta como 0.
  let pontuacao = 0;
  if (!cancelada) {
    const p = numeroOuNulo(body.pontuacao);
    if (p !== null) {
      if (!Number.isInteger(p) || p < 0) {
        return { erro: 'A pontuação deve ser um número inteiro maior ou igual a zero.' };
      }
      pontuacao = p;
    }
  }
  return {
    dados: {
      fk_usuario: Number(fk_usuario),
      fk_agencia: Number(fk_agencia),
      veiculo_placa,
      dia: new Date(dia),
      hora_marcada: hora_marcada ?? '',
      hora_inicio: cancelada ? '' : (hora_inicio ?? ''),
      hora_fim: cancelada ? '' : (hora_fim ?? ''),
      status,
      distancia_km,
      consumo_kml,
      valor,
      pontuacao,
    },
  };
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
    const rota = await prisma.rota.update({ where: { id }, data: dados });
    res.json(rota);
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