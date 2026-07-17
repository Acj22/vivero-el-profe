import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, getDocs, query, orderBy, where, Timestamp } from 'firebase/firestore';
import { RefreshCw, Search } from 'lucide-react';
import { format } from 'date-fns';

const TIPOS = ['Todos', 'Compra', 'Venta', 'Ajuste', 'Saldo Inicial'];

export default function Movimientos() {
  const [movs, setMovs]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tipo, setTipo]     = useState('Todos');
  const [desde, setDesde]   = useState('');
  const [hasta, setHasta]   = useState('');

  const load = async () => {
    setLoading(true);
    let q = query(collection(db, 'movimientos'), orderBy('fecha', 'desc'));
    if (desde) {
      q = query(collection(db, 'movimientos'),
        where('fecha', '>=', Timestamp.fromDate(new Date(desde))),
        orderBy('fecha', 'desc'));
    }
    const snap = await getDocs(q);
    setMovs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const filtered = movs.filter(m => {
    const matchTipo = tipo === 'Todos' || m.tipo === tipo;
    const matchSearch = m.codigo?.toLowerCase().includes(search.toLowerCase()) ||
      m.descripcion?.toLowerCase().includes(search.toLowerCase()) ||
      m.folio?.toLowerCase().includes(search.toLowerCase());
    return matchTipo && matchSearch;
  });

  const tipoBadge = {
    'Compra':       'badge-info',
    'Venta':        'badge-success',
    'Ajuste':       'badge-warning',
    'Saldo Inicial':'badge-neutral',
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Movimientos de Inventario</h1>
          <p className="page-subtitle">Historial de todos los movimientos de stock</p>
        </div>
        <button className="btn btn-secondary" onClick={load}>
          <RefreshCw size={16} /> Actualizar
        </button>
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 300 }}>
          <Search size={16} />
          <input className="form-control" placeholder="Buscar código, folio..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className="form-control" style={{ width: 160 }}
          value={tipo} onChange={e => setTipo(e.target.value)}>
          {TIPOS.map(t => <option key={t}>{t}</option>)}
        </select>
        <input className="form-control" type="date" style={{ width: 160 }}
          value={desde} onChange={e => setDesde(e.target.value)} />
        <input className="form-control" type="date" style={{ width: 160 }}
          value={hasta} onChange={e => setHasta(e.target.value)} />
        <button className="btn btn-outline btn-sm" onClick={load}>Filtrar</button>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Tipo</th>
                  <th>Folio</th>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Cantidad</th>
                  <th>Usuario</th>
                  <th>Observaciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(m => {
                  const fecha = m.fecha?.toDate ? m.fecha.toDate() : new Date();
                  return (
                    <tr key={m.id}>
                      <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                        {format(fecha, 'dd/MM/yyyy HH:mm')}
                      </td>
                      <td>
                        <span className={`badge ${tipoBadge[m.tipo] || 'badge-neutral'}`}>
                          {m.tipo}
                        </span>
                      </td>
                      <td style={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{m.folio || '—'}</td>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                        {m.codigo}
                      </td>
                      <td style={{ fontSize: '0.875rem' }}>{m.descripcion}</td>
                      <td style={{ fontWeight: 700, color: (m.cantidad || 0) >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                        {(m.cantidad || 0) >= 0 ? '+' : ''}{m.cantidad}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{m.usuario}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', maxWidth: 200 }}>
                        {m.observaciones}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {filtered.length === 0 && (
              <div className="empty-state" style={{ padding: '40px 24px' }}>
                <span style={{ color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
                  No hay movimientos con los filtros seleccionados
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
