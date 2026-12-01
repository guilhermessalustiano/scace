// Controle de acesso por papel.
// Hierarquia: VISUALIZADOR < EDITOR < ADMIN (cada papel herda o acesso do anterior).
const NIVEL = { VISUALIZADOR: 1, EDITOR: 2, ADMIN: 3 };

function temPapel(usuario, papelMinimo) {
  return (NIVEL[usuario?.papel] || 0) >= NIVEL[papelMinimo];
}

// Exige que o usuário logado tenha pelo menos o papel informado.
function exigirPapel(papelMinimo) {
  return (req, res, next) => {
    if (temPapel(req.user, papelMinimo)) return next();
    return res.status(403).json({ message: 'Você não tem permissão para esta ação.' });
  };
}

// Leitura (GET/HEAD/OPTIONS) liberada para qualquer usuário logado;
// criação, edição e exclusão exigem o papel informado.
function escritaExige(papelMinimo) {
  const exige = exigirPapel(papelMinimo);
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    return exige(req, res, next);
  };
}

module.exports = { NIVEL, temPapel, exigirPapel, escritaExige };
