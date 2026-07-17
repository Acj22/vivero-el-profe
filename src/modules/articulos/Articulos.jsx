import { useState, useEffect, useRef } from 'react';
import { db, storage } from '../../firebase/config';
import {
  collection, getDocs, addDoc, updateDoc, deleteDoc,
  doc, serverTimestamp, query, orderBy, where
} from 'firebase/firestore';
import { ref as storageRef, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import {
  Plus, Search, Edit2, Trash2, X, ImagePlus, Package,
  CheckCircle, XCircle, Eye
} from 'lucide-react';

const EMPTY = {
  codigo: '', nombre: '', descripcion: '',
  grupo: '', unidad: '', precioCompra: '',
  precioVenta: '', stock: 0, stockMinimo: 5,
  cuidados: '', caracteristicas: '',
  imagenUrl: '', activo: true,
};

function ArticuloModal({ item, onClose, onSaved, grupos, unidades }) {
  const [form, setForm]     = useState(item || EMPTY);
  const [imgFile, setImgFile] = useState(null);
  const [imgPreview, setImgPreview] = useState(item?.imagenUrl || '');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]  = useState({});
  const fileRef = useRef();
  const { toast } = useToast();
  const { user } = useAuth();

  const set = (field, value) => {
    setForm(f => ({ ...f, [field]: value }));
    setErrors(e => ({ ...e, [field]: '' }));
  };

  const validate = () => {
    const e = {};
    if (!form.codigo.trim())      e.codigo = 'El código es obligatorio';
    if (!form.descripcion.trim()) e.descripcion = 'La descripción es obligatoria';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleImage = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImgFile(file);
    setImgPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      let imagenUrl = form.imagenUrl || '';

      if (imgFile) {
        const path = `articulos/${Date.now()}_${imgFile.name}`;
        const sRef = storageRef(storage, path);
        await uploadBytes(sRef, imgFile);
        imagenUrl = await getDownloadURL(sRef);
        // Eliminar imagen anterior si existe
        if (form.imagenUrl) {
          try {
            await deleteObject(storageRef(storage, form.imagenUrl));
          } catch {}
        }
      }

      const payload = {
        ...form,
        imagenUrl,
        precioCompra: parseFloat(form.precioCompra) || 0,
        precioVenta:  parseFloat(form.precioVenta)  || 0,
        stock:        parseFloat(form.stock)        || 0,
        stockMinimo:  parseFloat(form.stockMinimo)  || 5,
        modificadoPor: user?.email,
        fechaModificacion: serverTimestamp(),
      };

      if (item?.id) {
        await updateDoc(doc(db, 'articulos', item.id), payload);
        toast('Artículo actualizado correctamente', 'success');
      } else {
        payload.fechaCreacion = serverTimestamp();
        payload.creadoPor = user?.email;
        await addDoc(collection(db, 'articulos'), payload);
        toast('Artículo registrado correctamente', 'success');
      }
      onSaved();
    } catch (err) {
      console.error(err);
      toast('Error al guardar el artículo: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-lg">
        <div className="modal-header">
          <h3 className="card-title">{item?.id ? 'Editar Artículo' : 'Nuevo Artículo'}</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 200px', gap: 24 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="form-group">
                <label className="form-label required">Código</label>
                <input className={`form-control ${errors.codigo ? 'error' : ''}`}
                  value={form.codigo}
                  onChange={e => set('codigo', e.target.value.toUpperCase())}
                  placeholder="Ej: PLT-001" />
                {errors.codigo && <span className="form-error">{errors.codigo}</span>}
              </div>

              <div className="form-group">
                <label className="form-label required">Descripción</label>
                <textarea className={`form-control ${errors.descripcion ? 'error' : ''}`}
                  value={form.descripcion}
                  onChange={e => set('descripcion', e.target.value)}
                  placeholder="Descripción del producto..." rows={2} />
                {errors.descripcion && <span className="form-error">{errors.descripcion}</span>}
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Grupo / Categoría</label>
                  <select className="form-control" value={form.grupo} onChange={e => set('grupo', e.target.value)}>
                    <option value="">Sin grupo</option>
                    {grupos.map(g => <option key={g.id} value={g.nombre}>{g.nombre}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Unidad de medida</label>
                  <select className="form-control" value={form.unidad} onChange={e => set('unidad', e.target.value)}>
                    <option value="">Selecciona unidad...</option>
                    {unidades.map(u => <option key={u.id} value={u.nombre}>{u.nombre}</option>)}
                  </select>
                </div>
              </div>

              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label">Precio de compra</label>
                  <input className="form-control" type="number" step="0.01" min="0"
                    value={form.precioCompra}
                    onChange={e => set('precioCompra', e.target.value)}
                    placeholder="0.00" />
                </div>
                <div className="form-group">
                  <label className="form-label">Precio de venta</label>
                  <input className="form-control" type="number" step="0.01" min="0"
                    value={form.precioVenta}
                    onChange={e => set('precioVenta', e.target.value)}
                    placeholder="0.00" />
                </div>
                <div className="form-group">
                  <label className="form-label">Stock mínimo</label>
                  <input className="form-control" type="number" min="0"
                    value={form.stockMinimo}
                    onChange={e => set('stockMinimo', e.target.value)}
                    placeholder="5" />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Cuidados / Necesidades</label>
                <textarea className="form-control"
                  value={form.cuidados}
                  onChange={e => set('cuidados', e.target.value)}
                  placeholder="¿Qué necesita esta planta? riego, luz, temperatura..." rows={2} />
              </div>

              <div className="form-group">
                <label className="form-label">Características / Para qué sirve</label>
                <textarea className="form-control"
                  value={form.caracteristicas}
                  onChange={e => set('caracteristicas', e.target.value)}
                  placeholder="Descripción de uso, beneficios, características especiales..." rows={2} />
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

            {/* Panel imagen */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-label">Imagen del artículo</div>
              {imgPreview ? (
                <div style={{ position: 'relative' }}>
                  <img src={imgPreview} alt="preview" className="image-preview"
                    style={{ width: '100%', height: 160 }} />
                  <button
                    style={{
                      position: 'absolute', top: 4, right: 4,
                      background: 'var(--color-danger)', color: '#fff',
                      border: 'none', borderRadius: 6, padding: '4px 6px',
                      cursor: 'pointer', display: 'flex',
                    }}
                    onClick={() => { setImgPreview(''); setImgFile(null); set('imagenUrl', ''); }}
                  >
                    <X size={14} />
                  </button>
                </div>
              ) : (
                <div className="image-upload" onClick={() => fileRef.current?.click()}>
                  <ImagePlus size={32} color="var(--color-text-muted)" style={{ margin: '0 auto 8px' }} />
                  <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
                    Clic para subir imagen
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                    JPG, PNG, WebP
                  </div>
                </div>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleImage}
              />
              {imgPreview && (
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => fileRef.current?.click()}
                >
                  <ImagePlus size={14} /> Cambiar imagen
                </button>
              )}
              <div className="form-hint">
                La imagen se guardará en Firebase Storage.
              </div>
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

export default function Articulos() {
  const [items, setItems]     = useState([]);
  const [grupos, setGrupos]   = useState([]);
  const [unidades, setUnidades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [modal, setModal]     = useState(null); // null | 'new' | item
  const [deleting, setDeleting] = useState(null);
  const { toast } = useToast();
  const { can } = useAuth();

  const load = async () => {
    setLoading(true);
    try {
      const [artSnap, grpSnap, uniSnap] = await Promise.all([
        getDocs(query(collection(db, 'articulos'), orderBy('codigo'))),
        getDocs(collection(db, 'catalogos/grupos/items')),
        getDocs(collection(db, 'catalogos/unidades/items')),
      ]);
      setItems(artSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setGrupos(grpSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setUnidades(uniSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      toast('Error al cargar datos: ' + e.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDelete = async (item) => {
    if (!window.confirm(`¿Eliminar el artículo "${item.codigo}"?`)) return;
    try {
      await deleteDoc(doc(db, 'articulos', item.id));
      toast('Artículo eliminado', 'success');
      load();
    } catch {
      toast('Error al eliminar', 'error');
    }
  };

  const filtered = items.filter(a =>
    a.codigo?.toLowerCase().includes(search.toLowerCase()) ||
    a.descripcion?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Artículos</h1>
          <p className="page-subtitle">Catálogo de productos del vivero</p>
        </div>
        {can('create') && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus size={18} /> Nuevo Artículo
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 360 }}>
          <Search size={16} />
          <input
            className="form-control"
            placeholder="Buscar por código o descripción..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
          {filtered.length} artículo{filtered.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="card">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Package size={28} /></div>
            <h3>No hay artículos</h3>
            <p>Comienza agregando tu primer artículo.</p>
            {can('create') && (
              <button className="btn btn-primary" onClick={() => setModal('new')}>
                <Plus size={16} /> Agregar artículo
              </button>
            )}
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Imagen</th>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Grupo</th>
                  <th>P. Compra</th>
                  <th>P. Venta</th>
                  <th>Stock</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(a => (
                  <tr key={a.id}>
                    <td>
                      {a.imagenUrl ? (
                        <img src={a.imagenUrl} alt={a.codigo}
                          style={{ width: 40, height: 40, borderRadius: 8, objectFit: 'cover' }} />
                      ) : (
                        <div style={{
                          width: 40, height: 40, borderRadius: 8,
                          background: 'var(--color-surface-2)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                          <Package size={16} color="var(--color-text-muted)" />
                        </div>
                      )}
                    </td>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                      {a.codigo}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>
                        {a.descripcion?.substring(0, 80)}{a.descripcion?.length > 80 ? '…' : ''}
                      </div>
                    </td>
                    <td>
                      {a.grupo
                        ? <span className="badge badge-info">{a.grupo}</span>
                        : <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>—</span>
                      }
                    </td>
                    <td style={{ fontWeight: 600 }}>${(a.precioCompra || 0).toFixed(2)}</td>
                    <td style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                      ${(a.precioVenta || 0).toFixed(2)}
                    </td>
                    <td>
                      <span className={`badge ${
                        (a.stock || 0) === 0 ? 'badge-danger'
                        : (a.stock || 0) <= (a.stockMinimo || 5) ? 'badge-warning'
                        : 'badge-success'
                      }`}>
                        {a.stock || 0} {a.unidad || 'pz'}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${a.activo !== false ? 'badge-success' : 'badge-neutral'}`}>
                        {a.activo !== false ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        {can('create') && (
                          <button className="btn-icon btn-sm" title="Editar"
                            onClick={() => setModal(a)}>
                            <Edit2 size={15} />
                          </button>
                        )}
                        {can('admin') && (
                          <button className="btn-icon btn-sm"
                            style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger-bg)' }}
                            title="Eliminar"
                            onClick={() => handleDelete(a)}>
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
        <ArticuloModal
          item={modal === 'new' ? null : modal}
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
          grupos={grupos}
          unidades={unidades}
        />
      )}
    </div>
  );
}
