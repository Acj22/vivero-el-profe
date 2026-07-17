import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import { Archive, AlertTriangle, Package, DollarSign, Search } from 'lucide-react';


export default function Inventario() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState('todos');
  const [search, setSearch] = useState('');
  const { fmt } = useConfig();

  useEffect(() => {
    const load = async () => {
      const snap = await getDocs(query(collection(db, 'articulos'), orderBy('codigo')));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    };
    load();
  }, []);

  const filtered = items
    .filter(a => a.activo !== false)
    .filter(a => {
      if (filtro === 'agotados') return (a.stock || 0) === 0;
      if (filtro === 'bajoStock') return (a.stock || 0) > 0 && (a.stock || 0) <= (a.stockMinimo || 5);
      return true;
    })
    .filter(a =>
      a.codigo?.toLowerCase().includes(search.toLowerCase()) ||
      a.nombre?.toLowerCase().includes(search.toLowerCase())
    );

  const valorTotal = items.reduce((s, a) => s + ((a.stock || 0) * (a.precioCompra || 0)), 0);
  const agotados = items.filter(a => (a.stock || 0) === 0).length;
  const bajoStock = items.filter(a => (a.stock || 0) > 0 && (a.stock || 0) <= (a.stockMinimo || 5)).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Inventario</h1>
          <p className="page-subtitle">Existencias actuales de todos los productos</p>
        </div>
      </div>

      {/* KPIs rápidos */}
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        <div className="kpi-card">
          <div className="kpi-icon green"><Archive size={22} /></div>
          <div>
            <div className="kpi-value">{items.filter(a => a.activo !== false).length}</div>
            <div className="kpi-label">Total artículos</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon blue"><DollarSign size={22} /></div>
          <div>
            <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{fmt(valorTotal)}</div>
            <div className="kpi-label">Valor inventario</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon amber"><AlertTriangle size={22} /></div>
          <div>
            <div className="kpi-value">{bajoStock}</div>
            <div className="kpi-label">Bajo stock</div>
          </div>
        </div>
        <div className="kpi-card">
          <div className="kpi-icon red"><Package size={22} /></div>
          <div>
            <div className="kpi-value">{agotados}</div>
            <div className="kpi-label">Agotados</div>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 320 }}>
          <Search size={16} />

          <input className="form-control" placeholder="Buscar artículo..."
            value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {[
            { k: 'todos', l: 'Todos' },
            { k: 'bajoStock', l: `Bajo Stock (${bajoStock})` },
            { k: 'agotados', l: `Agotados (${agotados})` },
          ].map(t => (
            <button key={t.k} className={`tab ${filtro === t.k ? 'active' : ''}`}
              onClick={() => setFiltro(t.k)}>
              {t.l}
            </button>
          ))}
        </div>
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
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Grupo</th>
                  <th>Stock Actual</th>
                  <th>Stock Mínimo</th>
                  <th>P. Compra</th>
                  <th>Valor</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(a => {
                  const stock = a.stock || 0;
                  const stockMin = a.stockMinimo || 5;
                  const valor = stock * (a.precioCompra || 0);
                  const estado = stock === 0 ? 'agotado' : stock <= stockMin ? 'bajo' : 'ok';
                  return (
                    <tr key={a.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                        {a.codigo}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{a.nombre || '—'}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          {a.descripcion?.substring(0, 50)}
                        </div>
                      </td>
                      <td>{a.grupo || '—'}</td>
                      <td>
                        <span style={{
                          fontWeight: 700, fontSize: '1rem',
                          color: estado === 'agotado' ? 'var(--color-danger)'
                            : estado === 'bajo' ? 'var(--color-accent)'
                              : 'var(--color-success)'
                        }}>
                          {stock}
                        </span>
                        {' '}{a.unidad || 'pz'}
                      </td>
                      <td style={{ color: 'var(--color-text-muted)' }}>{stockMin}</td>
                      <td>{fmt(a.precioCompra || 0)}</td>
                      <td style={{ fontWeight: 700 }}>{fmt(valor)}</td>
                      <td>
                        <span className={`badge ${estado === 'agotado' ? 'badge-danger'
                            : estado === 'bajo' ? 'badge-warning'
                              : 'badge-success'
                          }`}>
                          {estado === 'agotado' ? 'Agotado'
                            : estado === 'bajo' ? 'Bajo Stock'
                              : 'En Stock'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
