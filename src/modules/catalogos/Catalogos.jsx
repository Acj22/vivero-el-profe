import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, deleteDoc, doc, query, orderBy
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Plus, Trash2, BookOpen, Layers } from 'lucide-react';

const CATALOGOS = [
  { id: 'unidades',       label: 'Unidades de Medida', path: 'catalogos/unidades/items', placeholder: 'Ej: Pieza, Maceta, Bolsa' },
  { id: 'grupos',         label: 'Grupos de Plantas',  path: 'catalogos/grupos/items',   placeholder: 'Ej: Cactáceas, Suculentas, Interior' },
  { id: 'tipos',          label: 'Tipos de Plantas',   path: 'catalogos/tipos/items',    placeholder: 'Ej: Sol directo, Sombra, Semicactus' },
  { id: 'motivos_ajuste', label: 'Motivos de Ajuste',  path: 'catalogos/motivos_ajuste/items', placeholder: 'Ej: Planta marchita, Pérdida' },
  { id: 'formas_pago',    label: 'Formas de Pago',     path: 'catalogos/formas_pago/items', placeholder: 'Ej: Efectivo, Transferencia, Tarjeta' },
];

export default function Catalogos() {
  const [selectedCat, setSelectedCat] = useState(CATALOGOS[0]);
  const [items, setItems] = useState([]);
  const [newValue, setNewValue] = useState('');
  const [loading, setLoading] = useState(true);
  const [btnLoading, setBtnLoading] = useState(false);
  const { toast } = useToast();
  const { can } = useAuth();

  const loadItems = async (cat) => {
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, cat.path));
      setItems(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (err) {
      toast('Error al cargar elementos del catálogo', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems(selectedCat);
  }, [selectedCat]);

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    setBtnLoading(true);
    try {
      await addDoc(collection(db, selectedCat.path), {
        nombre: newValue.trim(),
        fechaCreacion: new Date()
      });
      toast('Elemento agregado', 'success');
      setNewValue('');
      loadItems(selectedCat);
    } catch (err) {
      toast('Error al agregar elemento', 'error');
    } finally {
      setBtnLoading(false);
    }
  };

  const handleDelete = async (itemId, itemName) => {
    if (!window.confirm(`¿Eliminar "${itemName}" de este catálogo?`)) return;
    try {
      await deleteDoc(doc(db, selectedCat.path, itemId));
      toast('Elemento eliminado', 'success');
      loadItems(selectedCat);
    } catch (err) {
      toast('Error al eliminar elemento', 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Administración de Catálogos</h1>
          <p className="page-subtitle">Gestiona las opciones secundarias del sistema</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '260px 1fr', gap: 24 }}>
        {/* Menu izquierdo de catálogos */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {CATALOGOS.map(cat => {
            const isActive = selectedCat.id === cat.id;
            return (
              <button
                key={cat.id}
                className="nav-item"
                style={{
                  background: isActive ? 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))' : 'var(--color-surface)',
                  color: isActive ? '#fff' : 'var(--color-text)',
                  border: '1px solid var(--color-border)',
                  boxShadow: isActive ? '0 2px 8px rgba(46,125,50,.35)' : 'var(--shadow-sm)',
                  justifyContent: 'flex-start',
                }}
                onClick={() => setSelectedCat(cat)}
              >
                <Layers size={18} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>

        {/* Detalle y CRUD del catálogo */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">{selectedCat.label}</span>
          </div>
          <div className="card-body">
            {can('create') && (
              <form onSubmit={handleAdd} style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
                <input
                  className="form-control"
                  value={newValue}
                  onChange={e => setNewValue(e.target.value)}
                  placeholder={selectedCat.placeholder}
                  disabled={btnLoading}
                />
                <button className="btn btn-primary" type="submit" disabled={btnLoading || !newValue.trim()}>
                  <Plus size={16} /> Agregar
                </button>
              </form>
            )}

            {loading ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: 30 }}>
                <div className="spinner" style={{ width: 32, height: 32 }} />
              </div>
            ) : items.length === 0 ? (
              <div className="empty-state" style={{ padding: '32px 24px' }}>
                <div className="empty-state-icon"><BookOpen size={24} /></div>
                <p style={{ margin: 0 }}>No hay elementos en este catálogo.</p>
              </div>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      <th>Nombre</th>
                      {can('admin') && <th style={{ width: 100 }}>Acciones</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {items.map(item => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 600 }}>{item.nombre}</td>
                        {can('admin') && (
                          <td>
                            <button
                              className="btn-icon btn-sm"
                              style={{ color: 'var(--color-danger)', borderColor: 'var(--color-danger-bg)' }}
                              onClick={() => handleDelete(item.id, item.nombre)}
                              title="Eliminar"
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
