const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const SECRET = process.env.JWT_SECRET;

async function authMiddleware(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1]; // Bearer <token>

  if (!token) {
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, SECRET);
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }

  try {
    // O papel vem do banco (e não só do token) para que uma mudança de papel
    // ou exclusão do usuário valha na hora, sem esperar o token expirar.
    const usuario = await prisma.usuario.findUnique({
      where: { id: decoded.id },
      select: { id: true, username: true, nome: true, email: true, papel: true },
    });
    if (!usuario) {
      return res.status(401).json({ error: 'Usuário não encontrado' });
    }
    req.user = usuario; // disponibiliza dados do usuário na rota
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Erro ao validar usuário' });
  }
}

module.exports = authMiddleware;
