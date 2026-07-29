import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { ShieldCheck, Save, Lock, Info } from 'lucide-react';

/* ─── Definición de todos los permisos disponibles ──────── */
const ACCIONES = [
  {
    key: 'read',
    label: 'Consulta / Lectura',
    desc: 'Ver listados, reportes y datos del sistema',
    icon: '👁️',
  },
  {
    key: 'create',
    label: 'Crear y Editar Registros',
    desc: 'Crear o modificar artículos, socios y catálogos',
    icon: '✏️',
  },
  {
    key: 'sell',
    label: 'Registrar Ventas',
    desc: 'Crear nuevas ventas y emitir tickets',
    icon: '💰',
  },
  {
    key: 'buy',
    label: 'Registrar Compras',
    desc: 'Crear órdenes de compra a proveedores',
    icon: '🛒',
  },
  {
    key: 'inventory',
    label: 'Ajustes de Inventario',
    desc: 'Realizar ajustes manuales al stock',
    icon: '📦',
  },
  {
    key: 'admin',
    label: 'Administración Total',
    desc: 'Configuración del sistema, usuarios y cancelaciones',
    icon: '🔑',
  },
];

/* ─── Permisos por defecto para cada rol ─────────────────── */
const DEFAULTS = {
  admin: {
    read: true, create: true, sell: true, buy: true, inventory: true, admin: true,
  },
  cajero: {
    read: true, create: true, sell: true, buy: true, inventory: false, admin: false,
  },
  lectura: {
    read: true, create: false, sell: false, buy: false, inventory: false, admin: false,
  },
};

const ROL_INFO = {
  admin: {
    label: 'Administrador',
    color: 'var(--color-success)',
    bg: 'var(--color-success-bg)',
    locked: true, // admin siempre tiene todos los permisos
  },
  cajero: {
    label: 'Cajero',
    color: 'var(--color-info)',
    bg: 'var(--color-info-bg)',
    locked: false,
  },
  lectura: {
    label: 'Solo Lectura',
    color: 'var(--color-text-muted)',
    bg: 'var(--color-surface-2)',
    locked: false,
  },
};

export default function Permisos() {
  const [permisos, setPermisos] = useState(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const { can } = useAuth();

  // Cargar permisos desde Firestore
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const snap = await getDoc(doc(db, 'configuracion', 'permisos'));
        if (snap.exists()) {
          setPermisos(prev => ({ ...prev, ...snap.data().roles }));
        }
      } catch (e) {
        console.error('Error al cargar permisos:', e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const togglePermiso = (rol, accion) => {
    if (ROL_INFO[rol].locked) return; // No se puede modificar admin
    if (accion === 'read' && rol !== 'admin') return; // read siempre activo para otros roles
    setPermisos(prev => ({
      ...prev,
      [rol]: { ...prev[rol], [accion]: !prev[rol][accion] },
    }));
  };

  const handleSave = async () => {
    if (!can('admin')) {
      toast('Solo los administradores pueden modificar permisos', 'error');
      return;
    }
    setSaving(true);
    try {
      // Asegurar que admin siempre tenga todos los permisos
      const toSave = {
        ...permisos,
        admin: DEFAULTS.admin,
      };
      await setDoc(doc(db, 'configuracion', 'permisos'), {
        roles: toSave,
        actualizadoEn: serverTimestamp(),
      });
      toast('Permisos guardados correctamente', 'success');
    } catch (e) {
      toast('Error al guardar permisos: ' + e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!window.confirm('¿Restaurar todos los permisos a los valores predeterminados?')) return;
    setPermisos(DEFAULTS);
    toast('Permisos restablecidos (guarda para aplicar los cambios)', 'info');
  };

  if (!can('admin')) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 16 }}>
        <div className="empty-state-icon"><Lock size={32} /></div>
        <h3>Acceso restringido</h3>
        <p>Solo los administradores pueden gestionar los permisos del sistema.</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Permisos por Rol</h1>
          <p className="page-subtitle">Configura qué acciones puede realizar cada rol en el sistema</p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary" onClick={handleReset}>
            Restaurar predeterminados
          </button>
          {can('admin') && (
            <button className="btn btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <div className="spinner" style={{ width: 16, height: 16 }} /> : <><Save size={16} /> Guardar Permisos</>}
            </button>
          )}
        </div>
      </div>

      {/* Aviso informativo */}
      <div className="alert alert-info" style={{ marginBottom: 24, borderRadius: 'var(--radius-md)' }}>
        <Info size={18} />
        <div>
          <strong>Importante:</strong> El rol <strong>Administrador</strong> siempre tiene acceso completo y no puede modificarse.
          El permiso de <strong>Consulta/Lectura</strong> es obligatorio para todos los roles activos.
          Los cambios aplicarán en el próximo inicio de sesión de cada usuario.
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
          <div className="spinner" style={{ width: 40, height: 40 }} />
        </div>
      ) : (
        <div className="permissions-grid">
          {ACCIONES.map(accion => (
            <div key={accion.key} className="permission-card">
              <div className="permission-card-header">
                <span style={{ fontSize: '1.25rem' }}>{accion.icon}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--color-text)' }}>
                    {accion.label}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 2 }}>
                    {accion.desc}
                  </div>
                </div>
              </div>

              <div>
                {Object.keys(ROL_INFO).map(rol => {
                  const info = ROL_INFO[rol];
                  const checked = permisos[rol]?.[accion.key] ?? false;
                  const isLocked = info.locked || (accion.key === 'read' && rol !== 'admin');

                  return (
                    <div key={rol} className="permission-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <span
                          className="badge"
                          style={{
                            background: info.bg,
                            color: info.color,
                            minWidth: 120,
                            justifyContent: 'center',
                          }}
                        >
                          {isLocked && <Lock size={10} style={{ marginRight: 4 }} />}
                          {info.label}
                        </span>
                      </div>

                      <label
                        className="permission-checkbox"
                        style={{ cursor: isLocked ? 'default' : 'pointer', opacity: isLocked ? 0.7 : 1 }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isLocked}
                          onChange={() => togglePermiso(rol, accion.key)}
                        />
                        <span style={{ color: checked ? 'var(--color-success)' : 'var(--color-text-muted)' }}>
                          {checked ? 'Permitido' : 'Denegado'}
                        </span>
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
