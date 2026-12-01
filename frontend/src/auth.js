import { jwtDecode } from 'jwt-decode';

// Hierarquia de papéis: VISUALIZADOR < EDITOR < ADMIN.
// Isto só controla o que aparece na tela; quem bloqueia de fato é o backend.
const NIVEL = { VISUALIZADOR: 1, EDITOR: 2, ADMIN: 3 };

export const PAPEIS = [
  { valor: 'VISUALIZADOR', rotulo: 'Visualizador' },
  { valor: 'EDITOR',       rotulo: 'Editor' },
  { valor: 'ADMIN',        rotulo: 'Administrador' },
];

export function rotuloPapel(papel) {
  return PAPEIS.find(p => p.valor === papel)?.rotulo ?? papel ?? '—';
}

export function getPapel() {
  const token = localStorage.getItem('token');
  if (!token) return null;
  try {
    return jwtDecode(token).papel ?? null;
  } catch {
    return null;
  }
}

export function temPapel(papelMinimo) {
  return (NIVEL[getPapel()] || 0) >= NIVEL[papelMinimo];
}

export const podeEditar = () => temPapel('EDITOR');
export const eAdmin = () => temPapel('ADMIN');
