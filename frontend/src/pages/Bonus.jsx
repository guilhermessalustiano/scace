import { useEffect, useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  flexRender,
} from '@tanstack/react-table';
import api from '../services/api';
import { podeEditar } from '../auth';

const hojeISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const EMPTY_FORM = () => ({ data: hojeISO(), valor: '', descricao: '' });

const fmtData = (s) => s ? new Date(s).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '—';
const fmtMoeda = (v) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v || 0);

// ── Componentes de UI ────────────────────────────────────────────────────────

const inputCls = "w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 outline-none focus:ring-2 focus:ring-yellow-300 focus:border-yellow-300 dark:focus:ring-yellow-300 dark:focus:border-yellow-300 transition";
const labelCls = "block text-xs font-semibold text-gray-600 dark:text-gray-400 mb-1";

function BtnIconPage({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-2.5 py-1 text-sm border border-gray-200 dark:border-gray-600 rounded-md bg-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition"
    >
      {children}
    </button>
  );
}

function Modal({ children, onClose }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 p-8 overflow-y-auto"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white dark:bg-gray-800 rounded-xl w-full max-w-lg shadow-2xl border border-gray-200 dark:border-gray-700">
        {children}
      </div>
    </div>
  );
}

function ModalHeader({ title, danger, onClose }) {
  return (
    <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-gray-700">
      <h3 className={`text-base font-semibold ${danger ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-100'}`}>
        {title}
      </h3>
      <button
        onClick={onClose}
        className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-xl leading-none transition"
      >
        ×
      </button>
    </div>
  );
}

function ModalFooter({ children }) {
  return (
    <div className="flex justify-end gap-2 px-5 py-4 border-t border-gray-200 dark:border-gray-700">
      {children}
    </div>
  );
}

function BtnCancelar({ onClick }) {
  return (
    <button
      onClick={onClick}
      className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg bg-transparent text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
    >
      Cancelar
    </button>
  );
}

function BtnSalvar({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2 text-sm font-medium rounded-lg bg-yellow-300 hover:bg-yellow-400 text-gray-900 disabled:opacity-60 disabled:cursor-not-allowed transition"
    >
      {children}
    </button>
  );
}

function BtnExcluir({ onClick, disabled, children }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="px-4 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-60 disabled:cursor-not-allowed transition"
    >
      {children}
    </button>
  );
}

function ErroBanner({ msg }) {
  return (
    <div className="text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
      {msg}
    </div>
  );
}

function CamposBonus({ form, setForm }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={labelCls}>Data</label>
          <input className={inputCls} type="date" value={form.data} onChange={e => setForm(f => ({ ...f, data: e.target.value }))} />
        </div>
        <div>
          <label className={labelCls}>Valor (R$)</label>
          <input className={inputCls} type="number" min="0" step="0.01" value={form.valor} onChange={e => setForm(f => ({ ...f, valor: e.target.value }))} placeholder="0,00" />
        </div>
      </div>
      <div>
        <label className={labelCls}>Descrição</label>
        <input className={inputCls} value={form.descricao} maxLength={191} onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))} placeholder="Ex.: Bônus por meta de entregas" />
      </div>
    </>
  );
}

// ── Bonus ────────────────────────────────────────────────────────────────────

export default function Bonus() {
  const [bonus, setBonus] = useState([]);
  const [loading, setLoading] = useState(true);
  const [globalFilter, setGlobalFilter] = useState('');
  const [sorting, setSorting] = useState([{ id: 'data', desc: true }]);
  const [modal, setModal] = useState(null);
  const [selecionado, setSelecionado] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState('');

  const carregar = () => {
    setLoading(true);
    api.get('/bonus')
      .then(res => setBonus(res.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { carregar(); }, []);

  const abrirCriar = () => { setForm(EMPTY_FORM()); setErro(''); setModal('criar'); };
  const abrirEditar = (b) => {
    setSelecionado(b);
    setForm({ data: b.data ? b.data.slice(0, 10) : '', valor: String(b.valor), descricao: b.descricao });
    setErro(''); setModal('editar');
  };
  const abrirExcluir = (b) => { setSelecionado(b); setErro(''); setModal('excluir'); };
  const fecharModal = () => { setModal(null); setSelecionado(null); setErro(''); };

  const validar = () => {
    if (!form.data || !form.valor || !form.descricao.trim()) { setErro('Todos os campos são obrigatórios.'); return false; }
    if (!(parseFloat(form.valor) > 0)) { setErro('O valor deve ser maior que zero.'); return false; }
    return true;
  };

  const salvar = async () => {
    if (!validar()) return;
    setSalvando(true);
    const payload = { data: form.data, valor: parseFloat(form.valor), descricao: form.descricao.trim() };
    try {
      if (modal === 'criar') await api.post('/bonus', payload);
      else await api.put(`/bonus/${selecionado.id}`, payload);
      fecharModal(); carregar();
    } catch (e) { setErro(e.response?.data?.message ?? 'Erro ao salvar bônus.'); }
    finally { setSalvando(false); }
  };

  const confirmarExcluir = async () => {
    setSalvando(true);
    try {
      await api.delete(`/bonus/${selecionado.id}`);
      fecharModal(); carregar();
    } catch (e) { setErro(e.response?.data?.message ?? 'Erro ao excluir bônus.'); }
    finally { setSalvando(false); }
  };

  const columns = useMemo(() => [
    { accessorKey: 'data', header: 'Data', size: 110, cell: ({ getValue }) => fmtData(getValue()) },
    { accessorKey: 'descricao', header: 'Descrição' },
    { accessorKey: 'valor', header: 'Valor', size: 130, cell: ({ getValue }) => fmtMoeda(getValue()) },
    {
      id: 'acoes', header: '', enableSorting: false, size: 100,
      cell: ({ row }) => (
        <div className="flex gap-1.5 justify-end">
          <button
            title="Editar"
            onClick={() => abrirEditar(row.original)}
            className="inline-flex items-center justify-center w-8 h-8 border border-gray-200 dark:border-gray-600 rounded-lg bg-transparent text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100 hover:border-gray-300 dark:hover:border-gray-500 transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          </button>
          <button
            title="Excluir"
            onClick={() => abrirExcluir(row.original)}
            className="inline-flex items-center justify-center w-8 h-8 border border-gray-200 dark:border-gray-600 rounded-lg bg-transparent text-gray-500 dark:text-gray-400 hover:bg-red-50 dark:hover:bg-red-900/30 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-700 transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>
      ),
    },
  ].filter(c => c.id !== 'acoes' || podeEditar()), []);

  const table = useReactTable({
    data: bonus, columns,
    state: { globalFilter, sorting },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  // ── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col gap-6 p-6">

      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Bônus</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">Valores em dinheiro somados ao faturamento bruto do mês.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              className="pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500 outline-none focus:ring-2 focus:ring-yellow-300 focus:border-yellow-300 dark:focus:ring-yellow-300 dark:focus:border-yellow-300 w-52 transition"
              placeholder="Buscar bônus..."
              value={globalFilter}
              onChange={e => setGlobalFilter(e.target.value)}
            />
          </div>
          {podeEditar() && (
            <button
              onClick={abrirCriar}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-yellow-300 hover:bg-yellow-400 text-gray-900 transition"
            >
              <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              Novo bônus
            </button>
          )}
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <span className="text-sm text-gray-500 dark:text-gray-400">Carregando...</span>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  {table.getHeaderGroups().map(hg => (
                    <tr key={hg.id}>
                      {hg.headers.map(header => {
                        const sorted = header.column.getIsSorted();
                        return (
                          <th
                            key={header.id}
                            style={{ width: header.column.columnDef.size }}
                            onClick={header.column.getToggleSortingHandler()}
                            className={`px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 border-b border-gray-200 dark:border-gray-700 whitespace-nowrap ${header.column.getCanSort() ? 'cursor-pointer select-none hover:text-gray-900 dark:hover:text-gray-100' : ''}`}
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {header.column.getCanSort() && (
                              <span className={`ml-1 ${sorted ? 'text-yellow-400' : 'opacity-40'}`}>
                                {sorted === 'asc' ? '↑' : sorted === 'desc' ? '↓' : '↕'}
                              </span>
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody>
                  {table.getRowModel().rows.length === 0 ? (
                    <tr>
                      <td colSpan={columns.length} className="text-center py-12 text-sm text-gray-400 dark:text-gray-500">
                        Nenhum bônus encontrado.
                      </td>
                    </tr>
                  ) : (
                    table.getRowModel().rows.map(row => (
                      <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition">
                        {row.getVisibleCells().map(cell => (
                          <td key={cell.id} className="px-4 py-3 border-b border-gray-100 dark:border-gray-700/50 text-gray-800 dark:text-gray-200 align-middle last:border-b-0">
                            {flexRender(cell.column.columnDef.cell, cell.getContext())}
                          </td>
                        ))}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Paginação */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 dark:border-gray-700 text-sm text-gray-500 dark:text-gray-400 flex-wrap gap-3">
              <div className="flex items-center gap-1.5">
                Exibindo{' '}
                <select
                  value={table.getState().pagination.pageSize}
                  onChange={e => table.setPageSize(Number(e.target.value))}
                  className="border border-gray-200 dark:border-gray-600 rounded-md px-2 py-1 text-xs bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 outline-none focus:ring-2 focus:ring-yellow-300"
                >
                  {[10, 20, 50].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                {' '}por página — {table.getFilteredRowModel().rows.length} resultado(s)
              </div>
              <div className="flex items-center gap-1">
                <BtnIconPage onClick={() => table.firstPage()} disabled={!table.getCanPreviousPage()}>«</BtnIconPage>
                <BtnIconPage onClick={() => table.previousPage()} disabled={!table.getCanPreviousPage()}>‹</BtnIconPage>
                {Array.from({ length: table.getPageCount() }, (_, i) => (
                  <button
                    key={i}
                    onClick={() => table.setPageIndex(i)}
                    className={`px-2.5 py-1 text-sm rounded-md border transition ${
                      table.getState().pagination.pageIndex === i
                        ? 'bg-yellow-300 border-yellow-300 text-gray-900 font-medium'
                        : 'border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                    }`}
                  >
                    {i + 1}
                  </button>
                ))}
                <BtnIconPage onClick={() => table.nextPage()} disabled={!table.getCanNextPage()}>›</BtnIconPage>
                <BtnIconPage onClick={() => table.lastPage()} disabled={!table.getCanNextPage()}>»</BtnIconPage>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Modal Criar / Editar */}
      {(modal === 'criar' || modal === 'editar') && (
        <Modal onClose={fecharModal}>
          <ModalHeader title={modal === 'criar' ? 'Novo bônus' : 'Editar bônus'} onClose={fecharModal} />
          <div className="px-5 py-4 flex flex-col gap-3">
            {erro && <ErroBanner msg={erro} />}
            <CamposBonus form={form} setForm={setForm} />
          </div>
          <ModalFooter>
            <BtnCancelar onClick={fecharModal} />
            <BtnSalvar onClick={salvar} disabled={salvando}>
              {salvando ? 'Salvando…' : modal === 'criar' ? 'Criar bônus' : 'Salvar alterações'}
            </BtnSalvar>
          </ModalFooter>
        </Modal>
      )}

      {/* Modal Excluir */}
      {modal === 'excluir' && (
        <Modal onClose={fecharModal}>
          <ModalHeader title="Excluir bônus" danger onClose={fecharModal} />
          <div className="px-5 py-4 flex flex-col gap-3">
            {erro && <ErroBanner msg={erro} />}
            <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
              Tem certeza que deseja excluir o bônus{' '}
              <strong className="text-gray-900 dark:text-gray-100">{selecionado?.descricao}</strong>{' '}
              ({fmtMoeda(selecionado?.valor)} em {fmtData(selecionado?.data)})?<br />
              Esta ação não pode ser desfeita.
            </p>
          </div>
          <ModalFooter>
            <BtnCancelar onClick={fecharModal} />
            <BtnExcluir onClick={confirmarExcluir} disabled={salvando}>{salvando ? 'Excluindo…' : 'Excluir'}</BtnExcluir>
          </ModalFooter>
        </Modal>
      )}
    </div>
  );
}
