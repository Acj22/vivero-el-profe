import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Leaf, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      toast('Por favor ingresa email y contraseña', 'warning');
      return;
    }

    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    }
    catch (err) {
      console.log("Código de error:", err.code);
      const msgs = {
        'auth/user-not-found': 'Usuario no encontrado.',
        'auth/wrong-password': 'Contraseña incorrecta.',
        'auth/invalid-email': 'Email inválido.',
        'auth/too-many-requests': 'Demasiados intentos. Espera un momento.',
        'auth/invalid-credential': 'Credenciales inválidas.',
      };
      toast(msgs[err.code] || 'Error al iniciar sesión.', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      background: 'var(--color-bg)',
      overflow: 'hidden',
    }}>
      {/* Panel izquierdo — decorativo */}
      <div style={{
        display: 'none',
        flex: 1,
        background: 'linear-gradient(145deg, #1B5E20 0%, #2E7D32 40%, #388E3C 70%, #FF8F00 120%)',
        padding: '48px',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
      }} className="login-bg-panel">
        {/* Círculos decorativos */}
        <div style={{
          position: 'absolute', width: 400, height: 400,
          borderRadius: '50%', background: 'rgba(255,255,255,.05)',
          top: -100, right: -100,
        }} />
        <div style={{
          position: 'absolute', width: 300, height: 300,
          borderRadius: '50%', background: 'rgba(255,255,255,.05)',
          bottom: 100, left: -80,
        }} />

        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 48 }}>
            <div style={{
              width: 48, height: 48,
              background: 'rgba(255,255,255,.2)',
              borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <Leaf size={24} color="#fff" />
            </div>
            <div>
              <div style={{ color: '#fff', fontWeight: 800, fontSize: '1.1rem' }}>Vivero "El Profe"</div>
            </div>
          </div>

          <h1 style={{ color: '#fff', fontSize: '2.5rem', fontWeight: 800, lineHeight: 1.2, marginBottom: 16 }}>
            Gestiona tu vivero<br />con inteligencia
          </h1>
          <p style={{ color: 'rgba(255,255,255,.75)', fontSize: '1rem', maxWidth: 380 }}>
            Control total de inventario, ventas, compras y reportes desde cualquier dispositivo.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 24, position: 'relative' }}>
          {[
            { v: 'Ventas', d: 'Control de ventas y tickets' },
            { v: 'Compras', d: 'Registro de proveedores' },
            { v: 'Inventario', d: 'Stock en tiempo real' },
          ].map(item => (
            <div key={item.v} style={{
              background: 'rgba(255,255,255,.1)',
              borderRadius: 12, padding: '16px',
              backdropFilter: 'blur(8px)',
              flex: 1,
            }}>
              <div style={{ color: '#fff', fontWeight: 700, marginBottom: 4 }}>{item.v}</div>
              <div style={{ color: 'rgba(255,255,255,.6)', fontSize: '0.75rem' }}>{item.d}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Panel derecho — formulario */}
      <div style={{
        width: '100%',
        maxWidth: 480,
        margin: '0 auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 24px',
      }}>
        <div style={{ width: '100%', maxWidth: 380 }}>
          {/* Logo mobile */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 40 }}>
            <div style={{
              width: 44, height: 44,
              background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
              borderRadius: 12,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 4px 14px rgba(46,125,50,.35)',
            }}>
              <Leaf size={22} color="#fff" />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--color-text)' }}>Vivero "El Profe"</div>
              <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)' }}>Sistema de Gestión</div>
            </div>
          </div>

          <h2 style={{ marginBottom: 6, color: 'var(--color-text)' }}>Iniciar sesión</h2>
          <p style={{ marginBottom: 32 }}>Ingresa tus credenciales para acceder al sistema.</p>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="form-group">
              <label className="form-label required">Correo electrónico</label>
              <input
                type="email"
                className="form-control"
                placeholder="correo@ejemplo.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                autoComplete="email"
              />
            </div>

            <div className="form-group">
              <label className="form-label required">Contraseña</label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showPwd ? 'text' : 'password'}
                  className="form-control"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  autoComplete="current-password"
                  style={{ paddingRight: 44 }}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(s => !s)}
                  style={{
                    position: 'absolute', right: 12, top: '50%',
                    transform: 'translateY(-50%)',
                    background: 'none', border: 'none', cursor: 'pointer',
                    color: 'var(--color-text-muted)', display: 'flex',
                  }}
                >
                  {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block btn-lg"
              disabled={loading}
              style={{ marginTop: 8 }}
            >
              {loading ? <div className="spinner" style={{ width: 20, height: 20 }} /> : 'Ingresar al sistema'}
            </button>
          </form>

          <p style={{ textAlign: 'center', fontSize: '0.75rem', marginTop: 32 }}>
            © 2025 Vivero "El Profe". Todos los derechos reservados.
          </p>
        </div>
      </div>

      <style>{`
        @media (min-width: 900px) {
          .login-bg-panel { display: flex !important; }
        }
      `}</style>
    </div>
  );
}
