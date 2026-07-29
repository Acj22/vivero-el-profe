import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Sun, Moon, LogOut, Search, Bell, AlertTriangle, Package, ShoppingCart, Users, Layers, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { db } from '../../firebase/config';
import { collection, getDocs, query, where, orderBy } from 'firebase/firestore';

export default function Navbar({ collapsed, onMenuClick, title }) {
  const { user, profile, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen]     = useState(false);
  const [bellOpen, setBellOpen]     = useState(false);
  const [time, setTime]             = useState(new Date());

  // Notificaciones de stock
  const [lowStockList, setLowStockList] = useState([]);
  const [stockLoading, setStockLoading] = useState(false);

  // Buscador global
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState({ articulos: [], socios: [], compras: [], ventas: [] });
  const [searchOpen, setSearchOpen]   = useState(false);
  const [searching, setSearching]     = useState(false);

  const searchRef = useRef();

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Cargar artículos en bajo stock para la campana de notificaciones
  const loadNotifications = async () => {
    setStockLoading(true);
    try {
      const snap = await getDocs(collection(db, 'articulos'));
      const arts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const low = arts.filter(a => (a.stock || 0) <= (a.stockMinimo || 5) && a.activo !== false);
      setLowStockList(low);
    } catch (e) {
      console.error('Error al cargar notificaciones de stock:', e);
    } finally {
      setStockLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 60000); // Actualizar cada minuto
    return () => clearInterval(interval);
  }, []);

  // Manejar Búsqueda Global
  const handleSearchInput = async (val) => {
    setSearchQuery(val);
    if (!val.trim()) {
      setSearchOpen(false);
      return;
    }
    setSearching(true);
    setSearchOpen(true);

    try {
      const term = val.toLowerCase().trim();

      const [aSnap, sSnap, cSnap, vSnap] = await Promise.all([
        getDocs(collection(db, 'articulos')),
        getDocs(collection(db, 'socios')),
        getDocs(collection(db, 'compras')),
        getDocs(collection(db, 'ventas')),
      ]);

      const arts = aSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(a => a.codigo?.toLowerCase().includes(term) || a.descripcion?.toLowerCase().includes(term))
        .slice(0, 5);

      const socs = sSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(s => s.codigo?.toLowerCase().includes(term) || s.nombre?.toLowerCase().includes(term))
        .slice(0, 5);

      const comps = cSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(c => c.folio?.toLowerCase().includes(term) || c.proveedorNombre?.toLowerCase().includes(term))
        .slice(0, 5);

      const vts = vSnap.docs.map(d => ({ id: d.id, ...d.data() }))
        .filter(v => v.folio?.toLowerCase().includes(term) || v.clienteNombre?.toLowerCase().includes(term))
        .slice(0, 5);

      setSearchResults({ articulos: arts, socios: socs, compras: comps, ventas: vts });
    } catch (e) {
      console.error(e);
    } finally {
      setSearching(false);
    }
  };

  const handleSelectResult = (type, item) => {
    setSearchOpen(false);
    setSearchQuery('');
    if (type === 'articulo') navigate('/articulos', { state: { openId: item.id } });
    if (type === 'socio') navigate('/socios', { state: { openId: item.id } });
    if (type === 'compra') navigate('/compras', { state: { openId: item.id } });
    if (type === 'venta') navigate('/ventas', { state: { openId: item.id } });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const formatDateTime = (date) => {
    return date.toLocaleString('es-MX', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
    });
  };

  const formatTimeShort = (date) => {
    return date.toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const rolLabel = { admin: 'Administrador', cajero: 'Cajero', lectura: 'Solo Lectura' };
  const displayName = user?.codigo || user?.nombre || user?.email || 'U';
  const initials = displayName.charAt(0).toUpperCase();

  const totalSearchCount =
    searchResults.articulos.length + searchResults.socios.length +
    searchResults.compras.length + searchResults.ventas.length;

  return (
    <header className={`navbar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="navbar-left" style={{ display: 'flex', alignItems: 'center', gap: 16, flex: 1 }}>
        <button className="btn-icon" onClick={onMenuClick} title="Menú">
          <Menu size={18} />
        </button>
        <span className="navbar-title">{title}</span>

        {/* BUSCADOR GLOBAL */}
        <div style={{ position: 'relative', flex: 1, maxWidth: 380 }} className="hide-mobile" ref={searchRef}>
          <div className="search-box" style={{ background: 'var(--color-surface-2)', border: '1px solid var(--color-border)', borderRadius: 20 }}>
            <Search size={15} style={{ color: 'var(--color-text-muted)' }} />
            <input
              className="form-control"
              style={{ background: 'transparent', border: 'none', padding: '6px 12px', fontSize: '0.85rem' }}
              placeholder="Buscador global (artículos, folios, socios)..."
              value={searchQuery}
              onChange={e => handleSearchInput(e.target.value)}
              onFocus={() => searchQuery.trim() && setSearchOpen(true)}
            />
            {searchQuery && (
              <button className="btn-icon btn-sm" onClick={() => { setSearchQuery(''); setSearchOpen(false); }}>
                <X size={14} />
              </button>
            )}
          </div>

          {/* Menú emergente de resultados de búsqueda */}
          {searchOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 995 }} onClick={() => setSearchOpen(false)} />
              <div style={{
                position: 'absolute', top: '110%', left: 0, right: 0,
                background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
                maxHeight: 400, overflowY: 'auto', zIndex: 996, padding: 12
              }}>
                {searching ? (
                  <div style={{ padding: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    Buscando en Firestore...
                  </div>
                ) : totalSearchCount === 0 ? (
                  <div style={{ padding: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>
                    No se encontraron coincidencias.
                  </div>
                ) : (
                  <div>
                    {searchResults.articulos.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Package size={14} /> Artículos ({searchResults.articulos.length})
                        </div>
                        {searchResults.articulos.map(a => (
                          <div key={a.id} className="search-result-item" onClick={() => handleSelectResult('articulo', a)}>
                            <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{a.codigo}</span> — {a.descripcion}
                          </div>
                        ))}
                      </div>
                    )}

                    {searchResults.socios.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-accent)', textTransform: 'uppercase', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Users size={14} /> Socios ({searchResults.socios.length})
                        </div>
                        {searchResults.socios.map(s => (
                          <div key={s.id} className="search-result-item" onClick={() => handleSelectResult('socio', s)}>
                            <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{s.codigo}</span> — {s.nombre}
                          </div>
                        ))}
                      </div>
                    )}

                    {searchResults.compras.length > 0 && (
                      <div style={{ marginBottom: 12 }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0277BD', textTransform: 'uppercase', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <ShoppingCart size={14} /> Compras ({searchResults.compras.length})
                        </div>
                        {searchResults.compras.map(c => (
                          <div key={c.id} className="search-result-item" onClick={() => handleSelectResult('compra', c)}>
                            <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{c.folio}</span> — {c.proveedorNombre}
                          </div>
                        ))}
                      </div>
                    )}

                    {searchResults.ventas.length > 0 && (
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#6A1B9A', textTransform: 'uppercase', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                          <Layers size={14} /> Ventas ({searchResults.ventas.length})
                        </div>
                        {searchResults.ventas.map(v => (
                          <div key={v.id} className="search-result-item" onClick={() => handleSelectResult('venta', v)}>
                            <span style={{ fontWeight: 700, fontFamily: 'monospace' }}>{v.folio}</span> — {v.clienteNombre || 'Mostrador'}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="navbar-right">
        {/* Fecha y hora */}
        <span className="navbar-clock hide-mobile">{formatDateTime(time)}</span>
        <span className="navbar-clock hide-desktop show-tablet">{formatTimeShort(time)}</span>

        {/* NOTIFICACIONES DE STOCK */}
        <div style={{ position: 'relative' }}>
          <button className="btn-icon" onClick={() => setBellOpen(b => !b)} title="Notificaciones de stock">
            <Bell size={18} />
            {lowStockList.length > 0 && (
              <span className="notification-badge">{lowStockList.length}</span>
            )}
          </button>

          {bellOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 998 }} onClick={() => setBellOpen(false)} />
              <div style={{
                position: 'absolute', top: 44, right: 0,
                background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
                width: 320, zIndex: 999, padding: 12
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid var(--color-border)' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>Alertas de Stock ({lowStockList.length})</span>
                  <button className="btn-icon btn-sm" onClick={loadNotifications}><X size={14} /></button>
                </div>

                {stockLoading ? (
                  <div style={{ padding: 12, textAlign: 'center' }}>Cargando alertas...</div>
                ) : lowStockList.length === 0 ? (
                  <div style={{ padding: 16, textAlign: 'center', fontSize: '0.85rem', color: 'var(--color-success)' }}>
                    ✓ Todo el stock está correcto.
                  </div>
                ) : (
                  <div style={{ maxHeight: 250, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {lowStockList.map(item => (
                      <div
                        key={item.id}
                        onClick={() => { setBellOpen(false); navigate('/inventario'); }}
                        style={{
                          padding: 8, borderRadius: 6, cursor: 'pointer',
                          background: item.stock === 0 ? 'var(--color-danger-bg)' : 'rgba(255,143,0,.1)',
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between'
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.8rem', fontFamily: 'monospace' }}>{item.codigo}</div>
                          <div style={{ fontSize: '0.75rem' }}>{item.descripcion?.substring(0, 24)}</div>
                        </div>
                        <span className={`badge ${item.stock === 0 ? 'badge-danger' : 'badge-warning'}`}>
                          {item.stock === 0 ? 'Agotado' : `Stock: ${item.stock}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--color-border)', textAlign: 'center' }}>
                  <button
                    className="btn btn-secondary btn-sm btn-block"
                    onClick={() => { setBellOpen(false); navigate('/inventario'); }}
                  >
                    Ver Inventario Completo
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Toggle tema */}
        <button className="btn-icon" onClick={toggleTheme} title={isDark ? 'Modo claro' : 'Modo oscuro'}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Avatar / menú usuario */}
        <div style={{ position: 'relative' }}>
          <div className="user-avatar" onClick={() => setMenuOpen(o => !o)} title="Mi cuenta">
            {initials}
          </div>

          {menuOpen && (
            <>
              <div style={{ position: 'fixed', inset: 0, zIndex: 998 }} onClick={() => setMenuOpen(false)} />
              <div style={{
                position: 'absolute', top: 44, right: 0,
                background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
                minWidth: 200, zIndex: 999, padding: '8px'
              }}>
                <div style={{ padding: '10px 12px 8px', borderBottom: '1px solid var(--color-border)', marginBottom: '4px' }}>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                    {user?.nombre || user?.email || '—'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>
                    {user?.codigo || ''}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-primary)', fontWeight: 600, marginTop: 2 }}>
                    {rolLabel[profile?.rol] || 'Usuario'}
                  </div>
                </div>

                <button className="nav-item" onClick={handleLogout} style={{ color: 'var(--color-danger)' }}>
                  <LogOut size={16} />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`
        .notification-badge {
          position: absolute; top: 2px; right: 2px;
          background: var(--color-danger); color: #fff;
          border-radius: 10px; padding: 2px 6px;
          font-size: 0.65rem; font-weight: 800;
        }
        .search-result-item {
          padding: 8px 10px; border-radius: 6px; cursor: pointer; font-size: 0.85rem;
        }
        .search-result-item:hover {
          background: var(--color-surface-2);
        }
      `}</style>
    </header>
  );
}
