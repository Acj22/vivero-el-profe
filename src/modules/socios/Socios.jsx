import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, serverTimestamp, query, orderBy
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Plus, Search, Edit2, Trash2, X, Users } from 'lucide-react';

const TIPOS = [
  { value: 'cliente',   label: 'Cliente' },
  { value: 'proveedor', label: 'Proveedor' },
  { value: 'ambos',     label: 'Cliente y Proveedor' },
];

const EMPTY = {
  codigo: '', nombre: '', tipo: 'cliente',
  telefono: '', email: '', direccion: '',
  rfc: '', observaciones: '', activo: true,
};

function SocioModal({ item, onClose, onSaved }) {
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
    if (!form.codigo.trim()) e.codigo = 'El código es obligatorio';
    if (!form.nombre.trim()) e.nombre = 'El nombre es obligatorio';
    if (!form.tipo)          e.tipo   = 'Selecciona el tipo';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const payload = {
        ...form,
        modificadoPor: user?.codigo || user?.email || 'Sistema',
        fechaModificacion: serverTimestamp(),
      };
      if (item?.id) {
        await updateDoc(doc(db, 'socios', item.id), payload);
        toast('Socio actualizado correctamente', 'success');
      } else {
        payload.fechaCreacion = serverTimestamp();
        payload.creadoPor = user?.codigo || user?.email || 'Sistema';
        await addDoc(collection(db, 'socios'), payload);
        toast('Socio registrado correctamente', 'success');
      }
      onSaved();
    } catch {
      toast('Error al guardar el socio', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-md">
        <div className="modal-header">
          <h3 className="card-title">{item?.id ? 'Editar Socio' : 'Nuevo Socio de Negocio'}</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Código</label>
              <input className={`form-control ${errors.codigo ? 'error' : ''}`}
                value={form.codigo}
                onChange={e => set('codigo', e.target.value.toUpperCase())}
                placeholder="Ej: CLI-001" />
              {errors.codigo && <span className="form-error">{errors.codigo}</span>}
            </div>
            <div className="form-group">
              <label className="form-label required">Tipo de socio</label>
              <select className={`form-control ${errors.tipo ? 'error' : ''}`}
                value={form.tipo}
                onChange={e => set('tipo', e.target.value)}>
                {TIPOS.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              {errors.tipo && <span className="form-error">{errors.tipo}</span>}
            </div>
          </div>

          <div className="form-group">
            <label className="form-label required">Nombre</label>
            <input className={`form-control ${errors.nombre ? 'error' : ''}`}
              value={form.nombre}
              onChange={e => set('nombre', e.target.value)}
              placeholder="Nombre completo o razón social" />
            {errors.nombre && <span className="form-error">{errors.nombre}</span>}
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Teléfono</label>
              <input className="form-control"
                value={form.telefono}
                onChange={e => set('telefono', e.target.value)}
                placeholder="10 dígitos" />
            </div>
            <div className="form-group">
              <label className="form-label">Correo electrónico</label>
              <input className="form-control" type="email"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                placeholder="correo@ejemplo.com" />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Dirección</label>
            <input className="form-control"
              value={form.direccion}
              onChange={e => set('direccion', e.target.value)}
              placeholder="Calle, número, colonia, ciudad..." />
          </div>

          <div className="form-group">
            <label className="form-label">RFC</label>
            <input className="form-control"
              value={form.rfc}
              onChange={e => set('rfc', e.target.value.toUpperCase())}
              placeholder="Ej: XAXX010101000" />
          </div>

          <div className="form-group">
            <label className="form-label">Observaciones</label>
            <textarea className="form-control"
              value={form.observaciones}
              onChange={e => set('observaciones', e.target.value)}
              placeholder="Notas adicionales..." rows={2} />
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

const tipoLabel = { cliente: 'Cliente', proveedor: 'Proveedor', ambos: 'Cliente/Prov.' };
const tipoBadge = { cliente: 'badge-info', proveedor: 'badge-warning', ambos: 'badge-success' };

export default function Socios() {
  const [items, setItems]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [modal, setModal]   = useState(null);
  const { toast } = useToast();
  const { can } = useAuth();

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(collection(db, 'socios'), orderBy('codigo')));
    setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar a "${item.nombre}"?`)) return;
    try {
      await deleteDoc(doc(db, 'socios', item.id));
      toast('Socio eliminado', 'success');
      load();
    } catch {
      toast('Error al eliminar', 'error');
    }
  };

  const filtered = items.filter(s => {
    const matchSearch = s.codigo?.toLowerCase().includes(search.toLowerCase()) ||
      s.nombre?.toLowerCase().includes(search.toLowerCase()) ||
      s.rfc?.toLowerCase().includes(search.toLowerCase());
    const matchTipo = filtroTipo === 'todos' || s.tipo === filtroTipo ||
      (filtroTipo === 'cliente' && s.tipo === 'ambos') ||
      (filtroTipo === 'proveedor' && s.tipo === 'ambos');
    return matchSearch && matchTipo;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Socios de Negocio</h1>
          <p className="page-subtitle">Clientes y proveedores del vivero</p>
        </div>
        {can('create') && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus size={18} /> Nuevo Socio
          </button>
        )}
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 360 }}>
          <Search size={16} />
          <input className="form-control"
            placeholder="Buscar por código, nombre o RFC..."
            value={search}
            onChange={e => setSearch(e.target.value)} />
        </div>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {[
            { k: 'todos',     l: 'Todos' },
            { k: 'cliente',   l: 'Clientes' },
            { k: 'proveedor', l: 'Proveedores' },
          ].map(t => (
            <button
              key={t.k}
              className={`tab ${filtroTipo === t.k ? 'active' : ''}`}
              onClick={() => setFiltroTipo(t.k)}
            >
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
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Users size={28} /></div>
            <h3>No hay socios</h3>
            <p>Agrega clientes y proveedores para comenzar.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Tipo</th>
                  <th>Teléfono</th>
                  <th>RFC</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                      {s.codigo}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{s.nombre}</div>
                      {s.email && <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{s.email}</div>}
                    </td>
                    <td>
                      <span className={`badge ${tipoBadge[s.tipo] || 'badge-neutral'}`}>
                        {tipoLabel[s.tipo] || s.tipo}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.875rem' }}>{s.telefono || '—'}</td>
                    <td style={{ fontFamily: 'monospace', fontSize: '0.875rem' }}>{s.rfc || '—'}</td>
                    <td>
                      <span className={`badge ${s.activo !== false ? 'badge-success' : 'badge-neutral'}`}>
                        {s.activo !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {can('create') && (
                          <button className="btn-icon btn-sm" title="Editar" onClick={() => setModal(s)}>
                            <Edit2 size={15} />
                          </button>
                        )}
                        {can('admin') && (
                          <button
                            className="btn-icon btn-sm"
                            style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger-bg)' }}
                            title="Eliminar"
                            onClick={() => handleDelete(s)}
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <SocioModal
          item={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}
    </div>
  );
}
