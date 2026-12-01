const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes     = require('./routes/auth');
const usuariosRoutes = require('./routes/usuarios');
const veiculosRoutes = require('./routes/veiculos');
const agenciasRoutes = require('./routes/agencias');
const rotasRoutes    = require('./routes/rotas');
const custosRoutes   = require('./routes/custos');
const dashboardRoutes = require('./routes/dashboard');
const bonusRoutes     = require('./routes/bonus');

const authMiddleware = require('./../middleware/auth');
const { escritaExige } = require('./../middleware/papel');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Rota pública (sem autenticação)
app.use('/api', authRoutes);

// Rotas protegidas
// Leitura: qualquer papel. Escrita: EDITOR ou ADMIN. Usuários: só ADMIN escreve
// (a listagem é filtrada dentro da rota, ver routes/usuarios.js).
app.use('/api/usuarios',  authMiddleware, escritaExige('ADMIN'),  usuariosRoutes);
app.use('/api/veiculos',  authMiddleware, escritaExige('EDITOR'), veiculosRoutes);
app.use('/api/agencias',  authMiddleware, escritaExige('EDITOR'), agenciasRoutes);
app.use('/api/rotas',     authMiddleware, escritaExige('EDITOR'), rotasRoutes);
app.use('/api/custos',    authMiddleware, escritaExige('EDITOR'), custosRoutes);
app.use('/api/bonus',     authMiddleware, escritaExige('EDITOR'), bonusRoutes);
app.use('/api/dashboard', authMiddleware, dashboardRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.listen(PORT, () => {
  console.log(`Backend rodando na porta ${PORT}`);
});
