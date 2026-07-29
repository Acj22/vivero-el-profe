import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, serverTimestamp, query, orderBy, where
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Plus, Search, Edit2, Trash2, X, Users, Key } from 'lucide-react';

const ROLES = [
  { value: 'admin',   label: 'Administrador' },
  { value: 'cajero',  label: 'Cajero' },
  { value: 'lectura', label: 'Solo Lectura' },
];

const EMPTY = {
  codigo: '', nombre: '', password: '',
  rol: 'lectura', grupo: 'Ventas', activo: true,
};

function UsuarioModal({ item, onClose, onSaved }) {
  const [form, setForm]   = useState(item || EMPTY);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const set = (f, v) => {
    setForm(prev => ({ ...prev, [f]: v }));
    setErrors(e => ({ ...e, [f]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.codigo.trim()) e.codigo = 'El código de usuario es obligatorio';
    if (!form.nombre.trim()) e.nombre = 'El nombre es obligatorio';
    if (!item && !form.password.trim()) e.password = 'La contraseña es obligatoria';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const cleanCode = form.codigo.trim().toUpperCase();

      // Validar si el código ya existe (solo al crear)
      if (!item) {
        const q = query(collection(db, 'usuarios'), where('codigo', '==', cleanCode));
        const snap = await getDocs(q);
        if (!snap.empty) {
          setErrors({ codigo: 'Este código de usuario ya está registrado' });
          setLoading(false);
          return;
        }
      }

      const payload = {
        ...form,
        codigo: cleanCode,
        modificadoPor: user?.codigo || user?.email || 'Sistema',
        fechaModificacion: serverTimestamp(),
      };

      if (item?.id) {
        // En edición, si la contraseña está vacía, no la actualizamos
        if (!form.password.trim()) {
          delete payload.password;
        }
        await updateDoc(doc(db, 'usuarios', item.id), payload);
        toast('Usuario actualizado correctamente', 'success');
      } else {
        payload.fechaCreacion = serverTimestamp();
        payload.creadoPor = user?.codigo || user?.email || 'Sistema';
        await addDoc(collection(db, 'usuarios'), payload);
        toast('Usuario registrado correctamente', 'success');
      }
      onSaved();
    } catch (err) {
      toast('Error al guardar el usuario: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-md">
        <div className="modal-header">
          <h3 className="card-title">{item?.id ? 'Editar Usuario' : 'Nuevo Usuario Interno'}</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Código de usuario</label>
              <input className={`form-control ${errors.codigo ? 'error' : ''}`}
                value={form.codigo}
                onChange={e => set('codigo', e.target.value)}
                placeholder="Ej: USR001"
                disabled={!!item} />
              {errors.codigo && <span className="form-error">{errors.codigo}</span>}
            </div>
            <div className="form-group">
              <label className="form-label required">Rol de usuario</label>
              <select className="form-control"
                value={form.rol}
                onChange={e => set('rol', e.target.value)}>
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label required">Nombre completo</label>
            <input className={`form-control ${errors.nombre ? 'error' : ''}`}
              value={form.nombre}
              onChange={e => set('nombre', e.target.value)}
              placeholder="Nombre del empleado" />
            {errors.nombre && <span className="form-error">{errors.nombre}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Grupo de personal</label>
              <input className="form-control"
                value={form.grupo}
                onChange={e => set('grupo', e.target.value)}
                placeholder="Ej: Ventas, Caja, Administración" />
            </div>
            <div className="form-group">
              <label className="form-label">Contraseña</label>
              <input className={`form-control ${errors.password ? 'error' : ''}`}
                type="text"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                placeholder={item ? 'Dejar en blanco para conservar' : 'Contraseña de acceso'} />
              {errors.password && <span className="form-error">{errors.password}</span>}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Estado</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <label className="toggle-switch">
                <input type="checkbox" checked={form.activo}
                  onChange={e => set('activo', e.target.checked)} />
                <span className="toggle-slider" />
              </label>
              <span style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                {form.activo ? 'Activo' : 'Inactivo'}
              </span>
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSubmit} disabled={loading}>
            {loading ? <div className="spinner" style={{ width: 16, height: 16 }} /> : 'Guardar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// Modal especial para restablecer contraseña
function ResetPasswordModal({ item, onClose }) {
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();

  const handleReset = async () => {
    if (!newPassword.trim()) {
      toast('Ingresa una nueva contraseña', 'warning');
      return;
    }
    setLoading(true);
    try {
      await updateDoc(doc(db, 'usuarios', item.id), {
        password: newPassword.trim(),
        modificadoPor: user?.codigo || user?.email || 'Sistema',
        fechaModificacion: serverTimestamp()
      });
      toast(`Contraseña de ${item.codigo} restablecida con éxito`, 'success');
      onClose();
    } catch (e) {
      toast('Error al restablecer contraseña: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-sm">
        <div className="modal-header">
          <h3 className="card-title">Restablecer Contraseña</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ fontSize: '0.85rem' }}>
            Establece una nueva contraseña para <strong>{item.nombre} ({item.codigo})</strong>:
          </p>
          <div className="form-group">
            <label className="form-label required">Nueva contraseña</label>
            <input className="form-control" type="text"
              value={newPassword} onChange={e => setNewPassword(e.target.value)}
              placeholder="Nueva clave de acceso" />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleReset} disabled={loading}>
            {loading ? <div className="spinner" style={{ width: 16, height: 16 }} /> : 'Restablecer'}
          </button>
        </div>
      </div>
    </div>
  );
}

const rolLabel = { admin: 'Administrador', cajero: 'Cajero', lectura: 'Solo Lectura' };
const rolBadge = { admin: 'badge-success', cajero: 'badge-info', lectura: 'badge-neutral' };

export default function Usuarios() {
  const [items, setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal]   = useState(null); // 'new' | item
  const [resetModal, setResetModal] = useState(null); // item
  const { toast } = useToast();
  const { can, user } = useAuth();

  const load = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(query(collection(db, 'usuarios'), orderBy('codigo')));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      toast('Error al cargar usuarios: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (item) => {
    if (item.codigo === 'ADMIN') {
      toast('No se puede eliminar el usuario administrador principal', 'error');
      return;
    }
    if (!window.confirm(`¿Eliminar al usuario "${item.nombre}"?`)) return;
    try {
      await deleteDoc(doc(db, 'usuarios', item.id));
      toast('Usuario eliminado', 'success');
      load();
    } catch {
      toast('Error al eliminar usuario', 'error');
    }
  };

  const filtered = items.filter(u =>
    u.codigo?.toLowerCase().includes(search.toLowerCase()) ||
    u.nombre?.toLowerCase().includes(search.toLowerCase()) ||
    u.grupo?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Usuarios Internos</h1>
          <p className="page-subtitle">Administración de accesos y permisos del personal</p>
        </div>
        {can('admin') && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus size={18} /> Nuevo Usuario
          </button>
        )}
      </div>

      {/* KPIs de administración de usuarios */}
      {!loading && items.length > 0 && (
        <div className="kpi-grid" style={{ marginBottom: 20 }}>
          <div className="kpi-card">
            <div className="kpi-icon blue"><Users size={22} /></div>
            <div>
              <div className="kpi-value">{items.length}</div>
              <div className="kpi-label">Total Usuarios</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon green"><Plus size={22} /></div>
            <div>
              <div className="kpi-value">{items.filter(u => u.activo !== false).length}</div>
              <div className="kpi-label">Activos</div>
            </div>
          </div>
          <div className="kpi-card">
            <div className="kpi-icon amber"><Key size={22} /></div>
            <div>
              <div className="kpi-value">{items.filter(u => u.rol === 'admin').length}</div>
              <div className="kpi-label">Administradores</div>
            </div>
          </div>
        </div>
      )}

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 360 }}>
          <Search size={16} />
          <input className="form-control"
            placeholder="Buscar por código, nombre o grupo..."
            value={search}
            onChange={e => setSearch(e.target.value)} />
        </div>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Users size={28} /></div>
            <h3>No hay usuarios</h3>
            <p>Agrega el personal interno para darles acceso.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Rol</th>
                  <th>Grupo de Personal</th>
                  <th>Contraseña Activa</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(u => {
                  const isSelf = u.codigo === user?.codigo;
                  return (
                    <tr key={u.id} style={isSelf ? { background: 'var(--color-success-bg)' } : {}}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)', display: 'flex', alignItems: 'center', gap: 6 }}>
                        {u.codigo}
                        {isSelf && <span className="badge badge-success" style={{ fontSize: '0.6rem', padding: '2px 6px' }}>Tú</span>}
                      </td>
                    <td style={{ fontWeight: 600, fontSize: '0.875rem' }}>{u.nombre}</td>
                    <td>
                      <span className={`badge ${rolBadge[u.rol] || 'badge-neutral'}`}>
                        {rolLabel[u.rol] || u.rol}
                      </span>
                    </td>
                    <td>{u.grupo || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.85rem' }}>
                      {can('admin') ? u.password : '••••••••'}
                    </td>
                    <td>
                      <span className={`badge ${u.activo !== false ? 'badge-success' : 'badge-neutral'}`}>
                        {u.activo !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {can('admin') && (
                          <>
                            <button className="btn-icon btn-sm" title="Editar" onClick={() => setModal(u)}>
                              <Edit2 size={15} />
                            </button>
                            <button className="btn-icon btn-sm" title="Restablecer Clave" onClick={() => setResetModal(u)}>
                              <Key size={15} />
                            </button>
                            {u.codigo !== 'ADMIN' && (
                              <button
                                className="btn-icon btn-sm"
                                style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger-bg)' }}
                                title="Eliminar"
                                onClick={() => handleDelete(u)}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <UsuarioModal
          item={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}

      {resetModal && (
        <ResetPasswordModal
          item={resetModal}
          onClose={() => setResetModal(null)}
        />
      )}
    </div>
  );
}
