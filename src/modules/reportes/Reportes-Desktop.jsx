import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, query, orderBy, where, Timestamp
} from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend, PieChart, Pie, Cell
} from 'recharts';
import { BarChart2, TrendingUp, ShoppingCart, Package, DollarSign, Tag } from 'lucide-react';
import { format, startOfWeek, startOfMonth, startOfYear, subDays } from 'date-fns';
import { es } from 'date-fns/locale';

const COLORS = ['#2E7D32','#FF8F00','#0277BD','#6A1B9A','#E65100','#00838F'];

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
      setVentas(vSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setCompras(cSnap.docs.map(d => ({ id: d.id, ...d.data() })));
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
          <p className="page-subtitle">Análisis de ventas, compras e inventario</p>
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
          { k: 'ventas',     l: 'Ventas',     icon: <TrendingUp size={14} /> },
          { k: 'compras',    l: 'Compras',    icon: <ShoppingCart size={14} /> },
          { k: 'inventario', l: 'Inventario', icon: <Package size={14} /> },
          { k: 'utilidades', l: 'Utilidades', icon: <DollarSign size={14} /> },
          { k: 'descuentos', l: 'Descuentos', icon: <Tag size={14} /> },
        ].map(t => (
          <button key={t.k} className={`tab ${tab === t.k ? 'active' : ''}`}
            onClick={() => setTab(t.k)}>
            {t.icon} {t.l}
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div className="spinner" style={{ width: 40, height: 40 }} />
        </div>
      ) : (
        <>
          {/* ─── VENTAS ─── */}
          {tab === 'ventas' && (
            <div>
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <div className="kpi-card">
                  <div className="kpi-icon green"><TrendingUp size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.3rem' }}>{fmt(totalVentas)}</div>
                    <div className="kpi-label">Total Ventas</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon blue"><BarChart2 size={22} /></div>
                  <div>
                    <div className="kpi-value">{ventas.length}</div>
                    <div className="kpi-label">Número de ventas</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon amber"><DollarSign size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.3rem' }}>
                      {ventas.length > 0 ? fmt(totalVentas / ventas.length) : fmt(0)}
                    </div>
                    <div className="kpi-label">Promedio por venta</div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header"><span className="card-title">Ventas por día</span></div>
                <div className="card-body" style={{ height: 300 }}>
                  {chartVentas.length === 0 ? (
                    <div className="empty-state">Sin datos en el período seleccionado</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartVentas}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                        <XAxis dataKey="dia" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
                        <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={v => `$${v}`} />
                        <Tooltip
                          formatter={(v) => [fmt(v), 'Ventas']}
                          contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                        />
                        <Bar dataKey="total" fill="#2E7D32" radius={[4,4,0,0]} name="Ventas" />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Tabla detalle ventas */}
              <div className="card" style={{ marginTop: 16 }}>
                <div className="card-header"><span className="card-title">Detalle de ventas</span></div>
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Total</th></tr>
                    </thead>
                    <tbody>
                      {ventas.slice().reverse().map(v => {
                        const fecha = v.fecha?.toDate ? v.fecha.toDate() : new Date();
                        return (
                          <tr key={v.id}>
                            <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary)' }}>
                              {v.folio}
                            </td>
                            <td style={{ fontSize: '0.875rem' }}>{format(fecha, 'dd/MM/yyyy')}</td>
                            <td>{v.clienteNombre || 'Mostrador'}</td>
                            <td style={{ fontWeight: 700, color: 'var(--color-success)' }}>{fmt(v.total)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {ventas.length === 0 && (
                    <div className="empty-state" style={{ padding: '40px 24px' }}>
                      Sin ventas en el período seleccionado
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── COMPRAS ─── */}
          {tab === 'compras' && (
            <div>
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <div className="kpi-card">
                  <div className="kpi-icon amber"><ShoppingCart size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.3rem' }}>{fmt(totalCompras)}</div>
                    <div className="kpi-label">Total Compras</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon blue"><BarChart2 size={22} /></div>
                  <div>
                    <div className="kpi-value">{compras.length}</div>
                    <div className="kpi-label">Número de compras</div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header"><span className="card-title">Compras por día</span></div>
                <div className="card-body" style={{ height: 300 }}>
                  {chartCompras.length === 0 ? (
                    <div className="empty-state">Sin datos en el período seleccionado</div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={chartCompras}>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                        <XAxis dataKey="dia" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
                        <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={v => `$${v}`} />
                        <Tooltip
                          formatter={(v) => [fmt(v), 'Compras']}
                          contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8 }}
                        />
                        <Bar dataKey="total" fill="#FF8F00" radius={[4,4,0,0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── INVENTARIO ─── */}
          {tab === 'inventario' && (
            <div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20 }}>
                <div className="card">
                  <div className="card-header"><span className="card-title">Valor por grupo</span></div>
                  <div className="card-body" style={{ height: 300 }}>
                    {pieData.length === 0 ? (
                      <div className="empty-state">Sin datos</div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={pieData} cx="50%" cy="50%" outerRadius={100}
                            dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                            labelLine={false}>
                            {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                          </Pie>
                          <Tooltip formatter={v => [fmt(v), 'Valor']} />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="card">
                  <div className="card-header"><span className="card-title">Productos críticos</span></div>
                  <div className="card-body" style={{ padding: '8px 0' }}>
                    {articulos
                      .filter(a => a.activo !== false && (a.stock || 0) <= (a.stockMinimo || 5))
                      .sort((a, b) => (a.stock || 0) - (b.stock || 0))
                      .map(a => (
                        <div key={a.id} style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          padding: '8px 20px', borderBottom: '1px solid var(--color-border-light)',
                        }}>
                          <div>
                            <div style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)', fontSize: '0.875rem' }}>
                              {a.codigo}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              {a.nombre || a.descripcion}
                            </div>
                          </div>
                          <span className={`badge ${(a.stock || 0) === 0 ? 'badge-danger' : 'badge-warning'}`}>
                            {a.stock || 0} pz
                          </span>
                        </div>
                      ))
                    }
                    {articulos.filter(a => a.activo !== false && (a.stock || 0) <= (a.stockMinimo || 5)).length === 0 && (
                      <div style={{ padding: '20px', textAlign: 'center', color: 'var(--color-success)', fontWeight: 600 }}>
                        ✓ No hay productos críticos
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ─── UTILIDADES ─── */}
          {tab === 'utilidades' && (
            <div>
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <div className="kpi-card">
                  <div className="kpi-icon green"><TrendingUp size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{fmt(totalVentas)}</div>
                    <div className="kpi-label">Ingresos (Ventas)</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon amber"><ShoppingCart size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem' }}>{fmt(totalCompras)}</div>
                    <div className="kpi-label">Egresos (Compras)</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className={`kpi-icon ${utilidad >= 0 ? 'green' : 'red'}`}>
                    <DollarSign size={22} />
                  </div>
                  <div>
                    <div className="kpi-value" style={{ fontSize: '1.1rem', color: utilidad >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                      {fmt(utilidad)}
                    </div>
                    <div className="kpi-label">Utilidad</div>
                  </div>
                </div>
                <div className="kpi-card">
                  <div className="kpi-icon blue"><BarChart2 size={22} /></div>
                  <div>
                    <div className="kpi-value" style={{ color: parseFloat(margen) >= 0 ? 'var(--color-success)' : 'var(--color-danger)' }}>
                      {margen}%
                    </div>
                    <div className="kpi-label">Margen de ganancia</div>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header"><span className="card-title">Estado de Resultados</span></div>
                <div className="card-body">
                  <table style={{ width: '100%', fontSize: '0.9rem' }}>
                    <tbody>
                      {[
                        { label: 'Ventas totales',      value: totalVentas,  bold: false, color: 'var(--color-success)' },
                        { label: 'Costo de compras',    value: -totalCompras, bold: false, color: 'var(--color-danger)' },
                        { label: 'UTILIDAD BRUTA',      value: utilidad,     bold: true, color: utilidad >= 0 ? 'var(--color-success)' : 'var(--color-danger)' },
                        { label: `MARGEN (${margen}%)`, value: null,         bold: true, color: 'var(--color-text)' },
                      ].map((row, i) => (
                        <tr key={i} style={{ borderBottom: '1px solid var(--color-border-light)' }}>
                          <td style={{ padding: '12px 8px', fontWeight: row.bold ? 800 : 400 }}>
                            {row.label}
                          </td>
                          <td style={{ padding: '12px 8px', textAlign: 'right', fontWeight: row.bold ? 800 : 600, color: row.color }}>
                            {row.value !== null ? fmt(Math.abs(row.value)) : `${margen}%`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ─── DESCUENTOS ─── */}
          {tab === 'descuentos' && (() => {
            const ventasConDescuento = ventas.filter(v => !v.cancelado && ((v.descuentoLineas || 0) + (v.descuentoDoc || 0)) > 0);
            const totalDescuentos = ventasConDescuento.reduce((s, v) => s + (v.descuentoLineas || 0) + (v.descuentoDoc || 0), 0);
            const pctConDescuento = ventas.filter(v => !v.cancelado).length > 0
              ? ((ventasConDescuento.length / ventas.filter(v => !v.cancelado).length) * 100).toFixed(1)
              : '0.0';
            const promDescuento = ventasConDescuento.length > 0 ? totalDescuentos / ventasConDescuento.length : 0;

            const descPorDia = ventasConDescuento.reduce((acc, v) => {
              const d = v.fecha?.toDate ? format(v.fecha.toDate(), 'dd/MM') : '?';
              acc[d] = (acc[d] || 0) + (v.descuentoLineas || 0) + (v.descuentoDoc || 0);
              return acc;
            }, {});
            const chartDesc = Object.entries(descPorDia).map(([dia, descuento]) => ({ dia, descuento }));

            return (
              <div>
                <div className="kpi-grid" style={{ marginBottom: 20 }}>
                  <div className="kpi-card">
                    <div className="kpi-icon amber"><Tag size={22} /></div>
                    <div>
                      <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{fmt(totalDescuentos)}</div>
                      <div className="kpi-label">Total descuentos otorgados</div>
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-icon blue"><BarChart2 size={22} /></div>
                    <div>
                      <div className="kpi-value">{ventasConDescuento.length}</div>
                      <div className="kpi-label">Ventas con descuento</div>
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-icon green"><TrendingUp size={22} /></div>
                    <div>
                      <div className="kpi-value">{pctConDescuento}%</div>
                      <div className="kpi-label">% de ventas con descuento</div>
                    </div>
                  </div>
                  <div className="kpi-card">
                    <div className="kpi-icon amber"><DollarSign size={22} /></div>
                    <div>
                      <div className="kpi-value" style={{ fontSize: '1.2rem' }}>{fmt(promDescuento)}</div>
                      <div className="kpi-label">Ahorro promedio por venta</div>
                    </div>
                  </div>
                </div>

                {chartDesc.length > 0 && (
                  <div className="card" style={{ marginBottom: 16 }}>
                    <div className="card-header"><span className="card-title">Descuentos por día</span></div>
                    <div className="card-body" style={{ height: 260 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartDesc}>
                          <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
                          <XAxis dataKey="dia" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
                          <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={v => `$${v}`} />
                          <Tooltip formatter={v => [fmt(v), 'Descuento']} contentStyle={{ background: 'var(--color-surface)', border: '1px solid var(--color-border)', borderRadius: 8 }} />
                          <Bar dataKey="descuento" fill="#FF8F00" radius={[4,4,0,0]} name="Descuento" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}

                <div className="card">
                  <div className="card-header"><span className="card-title">Ventas con descuento</span></div>
                  {ventasConDescuento.length === 0 ? (
                    <div className="empty-state" style={{ padding: '40px 24px' }}>Sin ventas con descuento en el período seleccionado</div>
                  ) : (
                    <div className="table-wrapper">
                      <table>
                        <thead>
                          <tr><th>Folio</th><th>Fecha</th><th>Cliente</th><th>Desc. Líneas</th><th>Desc. Doc.</th><th>Total desc.</th><th>Total venta</th></tr>
                        </thead>
                        <tbody>
                          {ventasConDescuento.slice().reverse().map(v => {
                            const fecha = v.fecha?.toDate ? v.fecha.toDate() : new Date();
                            const totalDesc = (v.descuentoLineas || 0) + (v.descuentoDoc || 0);
                            return (
                              <tr key={v.id}>
                                <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary)' }}>{v.folio}</td>
                                <td style={{ fontSize: '0.875rem' }}>{format(fecha, 'dd/MM/yyyy')}</td>
                                <td>{v.clienteNombre || 'Mostrador'}</td>
                                <td style={{ color: 'var(--color-danger)', fontWeight: 600 }}>
                                  {(v.descuentoLineas || 0) > 0 ? `-${fmt(v.descuentoLineas)}` : '—'}
                                </td>
                                <td style={{ color: 'var(--color-danger)', fontWeight: 600 }}>
                                  {(v.descuentoDoc || 0) > 0 ? `-${fmt(v.descuentoDoc)}` : '—'}
                                </td>
                                <td style={{ color: 'var(--color-accent)', fontWeight: 700 }}>{fmt(totalDesc)}</td>
                                <td style={{ fontWeight: 700, color: 'var(--color-success)' }}>{fmt(v.total)}</td>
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
          })()}
        </>
      )}
    </div>
  );
}
