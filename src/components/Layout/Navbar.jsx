import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Menu, Sun, Moon, LogOut } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';

export default function Navbar({ collapsed, onMenuClick, title }) {
  const { user, profile, logout } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const formatDateTime = (date) => {
    return date.toLocaleString('es-MX', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    });
  };

  const initials = (user?.email || 'U').charAt(0).toUpperCase();
  const rolLabel = { admin: 'Administrador', cajero: 'Cajero', lectura: 'Solo Lectura' };

  return (
    <header className={`navbar ${collapsed ? 'sidebar-collapsed' : ''}`}>
      <div className="navbar-left">
        <button className="btn-icon" onClick={onMenuClick} title="Menú">
          <Menu size={18} />
        </button>
        <span className="navbar-title">{title}</span>
      </div>

      <div className="navbar-right">
        {/* Fecha y hora corriente */}
        <span style={{
          fontSize: '0.85rem',
          color: 'var(--color-text-secondary)',
          fontWeight: 600,
          marginRight: 8,
          fontFamily: 'monospace',
          whiteSpace: 'nowrap'
        }} className="navbar-clock">
          {formatDateTime(time)}
        </span>

        {/* Toggle tema */}
        <button className="btn-icon" onClick={toggleTheme} title={isDark ? 'Modo claro' : 'Modo oscuro'}>
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Avatar / menú usuario */}
        <div style={{ position: 'relative' }}>
          <div
            className="user-avatar"
            onClick={() => setMenuOpen(o => !o)}
            title="Mi cuenta"
          >
            {initials}
          </div>

          {menuOpen && (
            <>
              <div
                style={{ position: 'fixed', inset: 0, zIndex: 998 }}
                onClick={() => setMenuOpen(false)}
              />
              <div
                style={{
                  position: 'absolute',
                  top: 44,
                  right: 0,
                  background: 'var(--color-surface)',
                  border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-lg)',
                  boxShadow: 'var(--shadow-lg)',
                  minWidth: 200,
                  zIndex: 999,
                  padding: '8px',
                }}
              >
                <div style={{
                  padding: '10px 12px 8px',
                  borderBottom: '1px solid var(--color-border)',
                  marginBottom: '4px',
                }}>
                  <div style={{ fontWeight: 700, fontSize: '0.875rem', color: 'var(--color-text)' }}>
                    {user?.email}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                    {rolLabel[profile?.rol] || 'Usuario'}
                  </div>
                </div>

                <button
                  className="nav-item"
                  onClick={handleLogout}
                  style={{ color: 'var(--color-danger)' }}
                >
                  <LogOut size={16} />
                  <span>Cerrar sesión</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
