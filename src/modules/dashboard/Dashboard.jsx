import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, query, where, orderBy, limit,
  getDocs, Timestamp, onSnapshot
} from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import {
  TrendingUp, ShoppingCart, Package, AlertTriangle,
  ArrowUpRight, Star, Clock
} from 'lucide-react';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, Legend
} from 'recharts';
import { format, startOfDay, startOfMonth, subDays } from 'date-fns';
import { es } from 'date-fns/locale';

function useDashboard() {
  const [data, setData] = useState({
    ventasHoy: 0, comprasHoy: 0,
    ventasMes: 0, comprasMes: 0,
    bajoStock: [], masVendidos: [], masComprados: [],
    ultimasVentas: [], ultimasCompras: [],
    chartData: [],
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const cargar = async () => {
      try {
        const hoy   = Timestamp.fromDate(startOfDay(new Date()));
        const mes   = Timestamp.fromDate(startOfMonth(new Date()));

        // Ventas hoy
        const vHoyQ = await getDocs(query(
          collection(db, 'ventas'),
          where('fecha', '>=', hoy)
        ));
        const ventasHoy = vHoyQ.docs.reduce((s, d) => s + (d.data().total || 0), 0);

        // Compras hoy
        const cHoyQ = await getDocs(query(
          collection(db, 'compras'),
          where('fecha', '>=', hoy)
        ));
        const comprasHoy = cHoyQ.docs.reduce((s, d) => s + (d.data().total || 0), 0);

        // Ventas mes
        const vMesQ = await getDocs(query(
          collection(db, 'ventas'),
          where('fecha', '>=', mes)
        ));
        const ventasMes = vMesQ.docs.reduce((s, d) => s + (d.data().total || 0), 0);

        // Compras mes
        const cMesQ = await getDocs(query(
          collection(db, 'compras'),
          where('fecha', '>=', mes)
        ));
        const comprasMes = cMesQ.docs.reduce((s, d) => s + (d.data().total || 0), 0);

        // Bajo stock
        const artQ = await getDocs(collection(db, 'articulos'));
        const bajoStock = artQ.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(a => a.activo !== false && (a.stock || 0) <= (a.stockMinimo || 5))
          .sort((a, b) => (a.stock || 0) - (b.stock || 0))
          .slice(0, 8);

        // Últimas ventas
        const uvQ = await getDocs(query(
          collection(db, 'ventas'),
          orderBy('fecha', 'desc'),
          limit(5)
        ));
        const ultimasVentas = uvQ.docs.map(d => ({ id: d.id, ...d.data() }));

        // Últimas compras
        const ucQ = await getDocs(query(
          collection(db, 'compras'),
          orderBy('fecha', 'desc'),
          limit(5)
        ));
        const ultimasCompras = ucQ.docs.map(d => ({ id: d.id, ...d.data() }));

        // Chart: últimos 7 días
        const chartData = [];
        for (let i = 6; i >= 0; i--) {
          const dia = subDays(new Date(), i);
          const ini = Timestamp.fromDate(startOfDay(dia));
          const fin = Timestamp.fromDate(startOfDay(subDays(dia, -1)));
          const vQ = await getDocs(query(collection(db, 'ventas'), where('fecha', '>=', ini), where('fecha', '<', fin)));
          const cQ = await getDocs(query(collection(db, 'compras'), where('fecha', '>=', ini), where('fecha', '<', fin)));
          chartData.push({
            dia: format(dia, 'dd MMM', { locale: es }),
            ventas: vQ.docs.reduce((s, d) => s + (d.data().total || 0), 0),
            compras: cQ.docs.reduce((s, d) => s + (d.data().total || 0), 0),
          });
        }

        setData({ ventasHoy, comprasHoy, ventasMes, comprasMes, bajoStock, ultimasVentas, ultimasCompras, chartData, masVendidos: [], masComprados: [] });
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    cargar();
  }, []);

  return { data, loading };
}

export default function Dashboard() {
  const { data, loading } = useDashboard();
  const { fmt } = useConfig();

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
        <div className="spinner" style={{ width: 40, height: 40 }} />
      </div>
    );
  }

  const kpis = [
    { label: 'Ventas del día',    value: fmt(data.ventasHoy),  icon: <TrendingUp size={22} />,  color: 'green' },
    { label: 'Compras del día',   value: fmt(data.comprasHoy), icon: <ShoppingCart size={22} />, color: 'amber' },
    { label: 'Ventas del mes',    value: fmt(data.ventasMes),  icon: <TrendingUp size={22} />,  color: 'blue'  },
    { label: 'Compras del mes',   value: fmt(data.comprasMes), icon: <ShoppingCart size={22} />, color: 'red'   },
  ];

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Resumen del negocio — {format(new Date(), "dd 'de' MMMM yyyy", { locale: es })}
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="kpi-grid" style={{ marginBottom: 24 }}>
        {kpis.map(k => (
          <div className="kpi-card" key={k.label}>
            <div className={`kpi-icon ${k.color}`}>{k.icon}</div>
            <div>
              <div className="kpi-value">{k.value}</div>
              <div className="kpi-label">{k.label}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Gráfica */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <span className="card-title">Ventas vs Compras — Últimos 7 días</span>
        </div>
        <div className="card-body" style={{ height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.chartData}>
              <defs>
                <linearGradient id="gv" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#2E7D32" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#2E7D32" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#FF8F00" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#FF8F00" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis dataKey="dia" tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--color-text-muted)' }} tickFormatter={v => `$${v}`} />
              <Tooltip
                formatter={(value, name) => [fmt(value), name === 'ventas' ? 'Ventas' : 'Compras']}
                contentStyle={{
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 8,
                  fontSize: 13,
                }}
              />
              <Legend />
              <Area type="monotone" dataKey="ventas" stroke="#2E7D32" fill="url(#gv)" strokeWidth={2} name="ventas" />
              <Area type="monotone" dataKey="compras" stroke="#FF8F00" fill="url(#gc)" strokeWidth={2} name="compras" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 20 }}>
        {/* Alertas bajo stock */}
        <div className="card">
          <div className="card-header">
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={18} color="var(--color-warning)" />
              Bajo Stock
            </span>
          </div>
          <div className="card-body" style={{ padding: '8px 0' }}>
            {data.bajoStock.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 24px' }}>
                <div style={{ color: 'var(--color-success)', fontSize: '0.875rem', fontWeight: 600 }}>
                  ✓ Todos los productos tienen stock suficiente
                </div>
              </div>
            ) : (
              data.bajoStock.map(a => (
                <div key={a.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 20px',
                  borderBottom: '1px solid var(--color-border-light)',
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                      {a.nombre || a.codigo}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{a.codigo}</div>
                  </div>
                  <span className={`badge ${(a.stock || 0) === 0 ? 'badge-danger' : 'badge-warning'}`}>
                    {a.stock || 0} pz
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Últimas ventas */}
        <div className="card">
          <div className="card-header">
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="var(--color-primary)" />
              Últimas Ventas
            </span>
          </div>
          <div className="card-body" style={{ padding: '8px 0' }}>
            {data.ultimasVentas.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 24px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>Sin ventas registradas</span>
              </div>
            ) : (
              data.ultimasVentas.map(v => (
                <div key={v.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 20px',
                  borderBottom: '1px solid var(--color-border-light)',
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                      {v.folio}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {v.clienteNombre || 'Mostrador'}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--color-primary)', fontSize: '0.9rem' }}>
                    ${(v.total || 0).toFixed(2)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Últimas compras */}
        <div className="card">
          <div className="card-header">
            <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Clock size={18} color="var(--color-accent)" />
              Últimas Compras
            </span>
          </div>
          <div className="card-body" style={{ padding: '8px 0' }}>
            {data.ultimasCompras.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 24px' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)' }}>Sin compras registradas</span>
              </div>
            ) : (
              data.ultimasCompras.map(c => (
                <div key={c.id} style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '10px 20px',
                  borderBottom: '1px solid var(--color-border-light)',
                }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                      {c.folio}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                      {c.proveedorNombre || 'Proveedor'}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--color-accent)', fontSize: '0.9rem' }}>
                    ${(c.total || 0).toFixed(2)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
