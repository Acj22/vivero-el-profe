import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, query, orderBy, where, Timestamp
} from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell
} from 'recharts';
import { BarChart2, TrendingUp, ShoppingCart, Package, DollarSign, CreditCard } from 'lucide-react';
import { format, startOfWeek, startOfMonth, startOfYear } from 'date-fns';
import { es } from 'date-fns/locale';

const COLORS = ['#2E7D32','#FF8F00','#0277BD','#6A1B9A','#E65100','#00838F','#D32F2F'];

const PERIODOS = [
  { k: 'hoy',    l: 'Hoy' },
  { k: 'semana', l: 'Esta semana' },
  { k: 'mes',    l: 'Este mes' },
  { k: 'anio',   l: 'Este año' },
];

export default function Reportes() {
  const [tab, setTab]         = useState('ventas');
  const [periodo, setPeriodo] = useState('mes');
  const [ventas, setVentas]   = useState([]);
  const [compras, setCompras] = useState([]);
  const [articulos, setArticulos] = useState([]);
  const [loading, setLoading] = useState(true);
  const { fmt } = useConfig();

  const getDesde = () => {
    const now = new Date();
    if (periodo === 'hoy')    return Timestamp.fromDate(new Date(now.toDateString()));
    if (periodo === 'semana') return Timestamp.fromDate(startOfWeek(now, { locale: es }));
    if (periodo === 'mes')    return Timestamp.fromDate(startOfMonth(now));
    if (periodo === 'anio')   return Timestamp.fromDate(startOfYear(now));
    return Timestamp.fromDate(startOfMonth(now));
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const desde = getDesde();
      const [vSnap, cSnap, aSnap] = await Promise.all([
        getDocs(query(collection(db, 'ventas'), where('fecha', '>=', desde), orderBy('fecha', 'asc'))),
        getDocs(query(collection(db, 'compras'), where('fecha', '>=', desde), orderBy('fecha', 'asc'))),
        getDocs(query(collection(db, 'articulos'), orderBy('codigo'))),
      ]);
      setVentas(vSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(v => !v.cancelado));
      setCompras(cSnap.docs.map(d => ({ id: d.id, ...d.data() })).filter(c => !c.cancelado));
      setArticulos(aSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    };
    load();
  }, [periodo]);

  // Agrupar ventas por día
  const ventasPorDia = ventas.reduce((acc, v) => {
    const d = v.fecha?.toDate ? format(v.fecha.toDate(), 'dd/MM') : '?';
    acc[d] = (acc[d] || 0) + (v.total || 0);
    return acc;
  }, {});
  const chartVentas = Object.entries(ventasPorDia).map(([dia, total]) => ({ dia, total }));

  const comprasPorDia = compras.reduce((acc, c) => {
    const d = c.fecha?.toDate ? format(c.fecha.toDate(), 'dd/MM') : '?';
    acc[d] = (acc[d] || 0) + (c.total || 0);
    return acc;
  }, {});
  const chartCompras = Object.entries(comprasPorDia).map(([dia, total]) => ({ dia, total }));

  const totalVentas  = ventas.reduce((s, v) => s + (v.total || 0), 0);
  const totalCompras = compras.reduce((s, c) => s + (c.total || 0), 0);
  const utilidad     = totalVentas - totalCompras;
  const margen       = totalVentas > 0 ? ((utilidad / totalVentas) * 100).toFixed(1) : '0.0';

  // Formas de pago agrupadas
  const ventasPorFP = ventas.reduce((acc, v) => {
    const fp = v.formaPago || 'Efectivo';
    acc[fp] = (acc[fp] || 0) + (v.total || 0);
    return acc;
  }, {});
  const chartFPVentas = Object.entries(ventasPorFP).map(([name, value]) => ({ name, value: parseFloat(value.toFixed(2)) }));

  const comprasPorFP = compras.reduce((acc, c) => {
    const fp = c.formaPago || 'Efectivo';
    acc[fp] = (acc[fp] || 0) + (c.total || 0);
    return acc;
  }, {});
  const chartFPCompras = Object.entries(comprasPorFP).map(([name, value]) => ({ name, value: parseFloat(value.toFixed(2)) }));

  // Inventario por grupo para pie chart
  const porGrupo = articulos.reduce((acc, a) => {
    const g = a.grupo || 'Sin grupo';
    if (!acc[g]) acc[g] = 0;
    acc[g] += (a.stock || 0) * (a.precioCompra || 0);
    return acc;
  }, {});
  const pieData = Object.entries(porGrupo).map(([name, value]) => ({ name, value: parseFloat(value.toFixed(2)) }));

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Reportes</h1>
          <p className="page-subtitle">Análisis de ventas, compras, inventario y formas de pago</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>Período:</span>
          <select className="form-control" style={{ width: 160 }}
            value={periodo} onChange={e => setPeriodo(e.target.value)}>
            {PERIODOS.map(p => <option key={p.k} value={p.k}>{p.l}</option>)}
          </select>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        {[
          { k: 'ventas',     l: 'Ventas',         icon: <TrendingUp size={14} /> },
          { k: 'compras',    l: 'Compras',        icon: <ShoppingCart size={14} /> },
          { k: 'formas_pago',l: 'Formas de Pago', icon: <CreditCard size={14} /> },
          { k: 'inventario', l: 'Inventario',     icon: <Package size={14} /> },
          { k: 'utilidades', l: 'Utilidades',     icon: <DollarSign size={14} /> },
        ].map(t => (
          <button key={t.k} className={`tab ${tab === t.k ? 'active' : ''}`}
            onClick={() => setTab(t.k)}>
            {t.icon} {t.l}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div className="spinner" style={{ width: 36, height: 36 }} />
        </div>
      ) : (
        <>
          {tab === 'ventas' && (
            <div>
              <div className="metrics-grid" style={{ marginBottom: 24 }}>
                <div className="metric-card">
                  <div className="metric-header">
                    <span className="metric-title">Total Ventas</span>
                    <div className="metric-icon" style={{ background: 'var(--color-primary-bg)', color: 'var(--color-primary)' }}><TrendingUp size={20} /></div>
                  </div>
                  <div className="metric-value" style={{ color: 'var(--color-primary)' }}>{fmt(totalVentas)}</div>
                  <div className="metric-footer"><span>{ventas.length} transacciones registradas</span></div>
                </div>
              </div>

              <div className="card" style={{ padding: 20 }}>
                <h3 className="card-title" style={{ marginBottom: 20 }}>Ventas por Día</h3>
                {chartVentas.length === 0 ? <p>No hay datos de ventas en este período.</p> : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart data={chartVentas}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="dia" />
                        <YAxis />
                        <Tooltip formatter={(v) => fmt(v)} />
                        <Bar dataKey="total" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'compras' && (
            <div>
              <div className="metrics-grid" style={{ marginBottom: 24 }}>
                <div className="metric-card">
                  <div className="metric-header">
                    <span className="metric-title">Total Compras</span>
                    <div className="metric-icon" style={{ background: 'rgba(255,143,0,.15)', color: 'var(--color-accent)' }}><ShoppingCart size={20} /></div>
                  </div>
                  <div className="metric-value" style={{ color: 'var(--color-accent)' }}>{fmt(totalCompras)}</div>
                  <div className="metric-footer"><span>{compras.length} compras a proveedores</span></div>
                </div>
              </div>

              <div className="card" style={{ padding: 20 }}>
                <h3 className="card-title" style={{ marginBottom: 20 }}>Compras por Día</h3>
                {chartCompras.length === 0 ? <p>No hay datos de compras en este período.</p> : (
                  <div style={{ width: '100%', height: 300 }}>
                    <ResponsiveContainer>
                      <BarChart data={chartCompras}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="dia" />
                        <YAxis />
                        <Tooltip formatter={(v) => fmt(v)} />
                        <Bar dataKey="total" fill="var(--color-accent)" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'formas_pago' && (
            <div>
              <div className="form-row-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div className="card" style={{ padding: 20 }}>
                  <h3 className="card-title" style={{ marginBottom: 16 }}>Ventas por Forma de Pago</h3>
                  {chartFPVentas.length === 0 ? <p>No hay ventas en este período.</p> : (
                    <>
                      <div style={{ width: '100%', height: 240 }}>
                        <ResponsiveContainer>
                          <PieChart>
                            <Pie data={chartFPVentas} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                              {chartFPVentas.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(v) => fmt(v)} />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <table className="detail-table" style={{ marginTop: 16 }}>
                        <thead>
                          <tr><th>Forma de Pago</th><th>Monto Acumulado</th></tr>
                        </thead>
                        <tbody>
                          {chartFPVentas.map((item, idx) => (
                            <tr key={idx}>
                              <td>
                                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: COLORS[idx % COLORS.length], marginRight: 8 }} />
                                {item.name}
                              </td>
                              <td style={{ fontWeight: 700 }}>{fmt(item.value)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>

                <div className="card" style={{ padding: 20 }}>
                  <h3 className="card-title" style={{ marginBottom: 16 }}>Compras por Forma de Pago</h3>
                  {chartFPCompras.length === 0 ? <p>No hay compras en este período.</p> : (
                    <>
                      <div style={{ width: '100%', height: 240 }}>
                        <ResponsiveContainer>
                          <PieChart>
                            <Pie data={chartFPCompras} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                              {chartFPCompras.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                              ))}
                            </Pie>
                            <Tooltip formatter={(v) => fmt(v)} />
                            <Legend />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <table className="detail-table" style={{ marginTop: 16 }}>
                        <thead>
                          <tr><th>Forma de Pago</th><th>Monto Acumulado</th></tr>
                        </thead>
                        <tbody>
                          {chartFPCompras.map((item, idx) => (
                            <tr key={idx}>
                              <td>
                                <span style={{ display: 'inline-block', width: 10, height: 10, borderRadius: '50%', background: COLORS[idx % COLORS.length], marginRight: 8 }} />
                                {item.name}
                              </td>
                              <td style={{ fontWeight: 700 }}>{fmt(item.value)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'inventario' && (
            <div className="card" style={{ padding: 20 }}>
              <h3 className="card-title" style={{ marginBottom: 20 }}>Valor del Inventario por Grupo</h3>
              <div style={{ width: '100%', height: 320 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100} label>
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(v) => fmt(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {tab === 'utilidades' && (
            <div className="metrics-grid">
              <div className="metric-card">
                <div className="metric-title">Ingresos (Ventas)</div>
                <div className="metric-value" style={{ color: 'var(--color-primary)' }}>{fmt(totalVentas)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-title">Egresos (Compras)</div>
                <div className="metric-value" style={{ color: 'var(--color-accent)' }}>{fmt(totalCompras)}</div>
              </div>
              <div className="metric-card">
                <div className="metric-title">Utilidad Bruta</div>
                <div className="metric-value" style={{ color: utilidad >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                  {fmt(utilidad)}
                </div>
                <div className="metric-footer"><span>Margen: {margen}%</span></div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
