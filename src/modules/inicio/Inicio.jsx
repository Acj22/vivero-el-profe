import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../../firebase/config';
import { collection, getDocs, query, orderBy, limit } from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import { useAuth } from '../../contexts/AuthContext';
import { Search, Tag, Users, ShoppingCart, Layers, User, Leaf, Phone, MapPin, FileText, X } from 'lucide-react';

/* ─── Buscador Global ──────────────────────────────────────── */
function GlobalSearch() {
  const [q, setQ] = useState('');
  const [results, setResults] = useState({});
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [allData, setAllData] = useState(null);
  const inputRef = useRef();
  const wrapperRef = useRef();
  const navigate = useNavigate();

  // Cargar todos los datos una sola vez
  useEffect(() => {
    const loadAll = async () => {
      try {
        const [artSnap, socSnap, venSnap, comSnap] = await Promise.all([
          getDocs(query(collection(db, 'articulos'), orderBy('codigo'), limit(500))),
          getDocs(query(collection(db, 'socios'), orderBy('codigo'), limit(500))),
          getDocs(query(collection(db, 'ventas'), orderBy('fechaCreacion', 'desc'), limit(200))),
          getDocs(query(collection(db, 'compras'), orderBy('fechaCreacion', 'desc'), limit(200))),
        ]);
        setAllData({
          articulos: artSnap.docs.map(d => ({ id: d.id, ...d.data() })),
          socios:    socSnap.docs.map(d => ({ id: d.id, ...d.data() })),
          ventas:    venSnap.docs.map(d => ({ id: d.id, ...d.data() })),
          compras:   comSnap.docs.map(d => ({ id: d.id, ...d.data() })),
        });
      } catch (e) {
        console.error('Error cargando datos para búsqueda:', e);
      }
    };
    loadAll();
  }, []);

  // Cerrar con click fuera
  useEffect(() => {
    const handler = (e) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const buscar = (text) => {
    setQ(text);
    if (!text.trim() || !allData) {
      setResults({});
      setOpen(false);
      return;
    }
    const lq = text.toLowerCase();

    const arts = allData.articulos.filter(a =>
      a.codigo?.toLowerCase().includes(lq) ||
      a.descripcion?.toLowerCase().includes(lq) ||
      a.nombre?.toLowerCase().includes(lq)
    ).slice(0, 4);

    const socios = allData.socios.filter(s =>
      s.codigo?.toLowerCase().includes(lq) ||
      s.nombre?.toLowerCase().includes(lq)
    ).slice(0, 4);

    const ventas = allData.ventas.filter(v =>
      v.folio?.toLowerCase().includes(lq) ||
      v.clienteNombre?.toLowerCase().includes(lq)
    ).slice(0, 4);

    const compras = allData.compras.filter(c =>
      c.folio?.toLowerCase().includes(lq) ||
      c.proveedorNombre?.toLowerCase().includes(lq)
    ).slice(0, 4);

    const newResults = {};
    if (arts.length)    newResults.articulos = arts;
    if (socios.length)  newResults.socios    = socios;
    if (ventas.length)  newResults.ventas    = ventas;
    if (compras.length) newResults.compras   = compras;

    setResults(newResults);
    const hasAny = Object.values(newResults).some(arr => arr.length > 0);
    setOpen(hasAny);
  };

  const handleSelect = (tipo, item) => {
    setQ('');
    setOpen(false);
    if (tipo === 'articulos') navigate('/articulos');
    else if (tipo === 'socios') navigate('/socios');
    else if (tipo === 'ventas') navigate('/ventas');
    else if (tipo === 'compras') navigate('/compras');
  };

  const GRUPOS = [
    { key: 'articulos', label: 'Artículos',  icon: <Tag size={12} />,         color: 'var(--color-primary)' },
    { key: 'socios',    label: 'Socios',     icon: <Users size={12} />,        color: 'var(--color-info)' },
    { key: 'ventas',    label: 'Ventas',     icon: <Layers size={12} />,       color: 'var(--color-success)' },
    { key: 'compras',   label: 'Compras',    icon: <ShoppingCart size={12} />, color: 'var(--color-accent)' },
  ];

  const totalResults = Object.values(results).reduce((s, arr) => s + arr.length, 0);

  return (
    <div ref={wrapperRef} className="global-search-wrapper">
      <div className="global-search-icon">
        <Search size={20} />
      </div>
      <input
        ref={inputRef}
        className="global-search-input"
        placeholder="Buscar artículos, socios, ventas, compras…"
        value={q}
        onChange={e => buscar(e.target.value)}
        onFocus={() => q && totalResults > 0 && setOpen(true)}
        autoComplete="off"
      />
      {q && (
        <button
          onClick={() => { setQ(''); setOpen(false); }}
          style={{
            position: 'absolute', right: 14, top: '50%',
            transform: 'translateY(-50%)',
            background: 'none', border: 'none', cursor: 'pointer',
            color: 'var(--color-text-muted)', display: 'flex',
          }}
        >
          <X size={16} />
        </button>
      )}

      {open && (
        <div className="global-search-results">
          {GRUPOS.map(g => {
            const items = results[g.key];
            if (!items || items.length === 0) return null;
            return (
              <div key={g.key}>
                <div className="global-search-group-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ color: g.color }}>{g.icon}</span>
                  {g.label}
                  <span style={{ marginLeft: 'auto', fontWeight: 600 }}>{items.length}</span>
                </div>
                {items.map(item => (
                  <div
                    key={item.id}
                    className="global-search-item"
                    onClick={() => handleSelect(g.key, item)}
                  >
                    <span className="global-search-item-code">
                      {item.codigo || item.folio || '—'}
                    </span>
                    <span className="global-search-item-name">
                      {item.descripcion || item.nombre || item.clienteNombre || item.proveedorNombre || '—'}
                    </span>
                    {g.key === 'articulos' && (
                      <span className={`badge global-search-item-badge ${
                        (item.stock || 0) === 0 ? 'badge-danger'
                        : (item.stock || 0) <= (item.stockMinimo || 5) ? 'badge-warning'
                        : 'badge-success'
                      }`}>
                        {item.stock || 0} {item.unidad || 'pz'}
                      </span>
                    )}
                    {g.key === 'ventas' && (
                      <span className="badge badge-info global-search-item-badge">
                        ${(item.total || 0).toFixed(2)}
                      </span>
                    )}
                    {g.key === 'compras' && (
                      <span className="badge badge-warning global-search-item-badge">
                        ${(item.total || 0).toFixed(2)}
                      </span>
                    )}
                    {g.key === 'socios' && item.tipo && (
                      <span className="badge badge-neutral global-search-item-badge" style={{ textTransform: 'capitalize' }}>
                        {item.tipo}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            );
          })}

          <div style={{
            padding: '8px 16px', fontSize: '0.75rem',
            color: 'var(--color-text-muted)', textAlign: 'center',
            borderTop: '1px solid var(--color-border-light)',
          }}>
            {totalResults} resultado{totalResults !== 1 ? 's' : ''} — Clic para ir al módulo
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Pantalla de Inicio ──────────────────────────────────── */
export default function Inicio() {
  const { config } = useConfig();
  const { user } = useAuth();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      minHeight: '70vh',
      padding: '40px 20px',
    }}>
      {/* Buscador global */}
      <div style={{ width: '100%', maxWidth: 600, marginBottom: 32 }}>
        <div style={{ textAlign: 'center', marginBottom: 16 }}>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', margin: 0 }}>
            Busca rápidamente en todos los módulos del sistema
          </p>
        </div>
        <GlobalSearch />
      </div>

      {/* Tarjeta de bienvenida */}
      <div className="card" style={{
        maxWidth: 600,
        width: '100%',
        padding: '40px 32px',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--shadow-lg)',
        border: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20
      }}>
        {/* Logo dinámico desde Cloudinary / configuración */}
        {config.logoUrl ? (
          <img
            src={config.logoUrl}
            alt="Logo Vivero El Profe"
            style={{
              width: 140,
              height: 140,
              borderRadius: 'var(--radius-lg)',
              objectFit: 'cover',
              border: '2px solid var(--color-primary)',
              boxShadow: 'var(--shadow-md)'
            }}
          />
        ) : (
          <div style={{
            width: 140,
            height: 140,
            borderRadius: 'var(--radius-lg)',
            background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-md)',
          }}>
            <Leaf size={64} color="#fff" />
          </div>
        )}

        <h1 style={{
          fontSize: '2.2rem',
          color: 'var(--color-primary)',
          fontWeight: 800,
          margin: '10px 0 0',
          textAlign: 'center',
        }}>
          {config.nombre || 'Vivero "El Profe"'}
        </h1>
        <p style={{
          fontSize: '1rem',
          color: 'var(--color-text-secondary)',
          maxWidth: 450,
          margin: 0,
          textAlign: 'center',
        }}>
          ¡Bienvenido{user?.nombre ? `, ${user.nombre}` : ''}! Selecciona una opción en el menú lateral o usa el buscador de arriba para comenzar.
        </p>

        {(config.direccion || config.telefono || config.rfc) && (
          <div style={{
            width: '100%',
            borderTop: '1px solid var(--color-border-light)',
            paddingTop: 20,
            marginTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: '0.9rem',
            color: 'var(--color-text-secondary)'
          }}>
            {config.direccion && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <MapPin size={18} color="var(--color-primary)" />
                <span>{config.direccion}</span>
              </div>
            )}
            {config.telefono && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Phone size={18} color="var(--color-primary)" />
                <span>{config.telefono}</span>
              </div>
            )}
            {config.rfc && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FileText size={18} color="var(--color-primary)" />
                <span>RFC: {config.rfc}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}