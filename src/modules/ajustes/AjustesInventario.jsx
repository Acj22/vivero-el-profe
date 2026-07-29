import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, doc, getDoc,
  serverTimestamp, query, orderBy, where,
  Timestamp, writeBatch, increment
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Plus, X, Sliders, Check } from 'lucide-react';
import { format } from 'date-fns';

const FALLBACK_MOTIVOS = [
  'Plantas dañadas', 'Plantas perdidas', 'Conteo físico',
  'Corrección administrativa', 'Merma', 'Robo', 'Otro'
];

function NuevoAjusteModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [articulos, setArticulos] = useState([]);
  const [articuloId, setArticuloId] = useState('');
  const [articuloSel, setArticuloSel] = useState(null);
  const [tipoAjuste, setTipoAjuste] = useState('entrada');
  const [cantidad, setCantidad] = useState('');
  const [motivos, setMotivos] = useState([]);
  const [motivo, setMotivo] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getDocs(collection(db, 'articulos'))
      .then(snap => {
        const list = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(a => a.activo !== false)
          .sort((a, b) => (a.codigo || '').localeCompare(b.codigo || ''));
        setArticulos(list);
      })
      .catch(err => toast('Error al cargar artículos: ' + err.message, 'error'));

    getDocs(collection(db, 'catalogos/motivos_ajuste/items'))
      .then(snap => {
        const list = snap.docs.map(d => d.data().nombre).filter(Boolean);
        setMotivos(list);
        if (list.length > 0) setMotivo(list[0]);
        else setMotivo(FALLBACK_MOTIVOS[0]);
      })
      .catch(() => {
        setMotivos(FALLBACK_MOTIVOS);
        setMotivo(FALLBACK_MOTIVOS[0]);
      });
  }, []);

  const handleArticulo = (id) => {
    setArticuloId(id);
    setArticuloSel(articulos.find(a => a.id === id) || null);
  };

  const handleGuardar = async () => {
    if (!articuloId) { toast('Selecciona un artículo', 'warning'); return; }
    const cantNum = parseFloat(cantidad);
    if (!cantidad || cantNum <= 0) { toast('Ingresa una cantidad válida', 'warning'); return; }

    // Validar que en una SALIDA no deje el inventario en negativo
    if (tipoAjuste === 'salida') {
      const artSnap = await getDoc(doc(db, 'articulos', articuloId));
      const currentStock = artSnap.exists() ? (artSnap.data().stock || 0) : (articuloSel?.stock || 0);
      if (currentStock - cantNum < 0) {
        toast(`No se puede realizar la salida: El stock del artículo quedarían en negativo (${currentStock - cantNum}). Stock disponible: ${currentStock}.`, 'error');
        return;
      }
    }

    setLoading(true);
    try {
      const userCode = user?.codigo || user?.nombre || user?.email || 'Sistema';
      const delta = tipoAjuste === 'entrada' ? cantNum : -cantNum;
      const batch = writeBatch(db);

      // Actualizar stock
      const artRef = doc(db, 'articulos', articuloId);
      batch.update(artRef, { stock: increment(delta) });

      // Movimiento
      const movRef = doc(collection(db, 'movimientos'));
      batch.set(movRef, {
        tipo: 'Ajuste',
        articuloId,
        codigo:      articuloSel?.codigo,
        descripcion: articuloSel?.descripcion,
        cantidad:    delta,
        fecha:       Timestamp.now(),
        usuario:     userCode,
        observaciones: `${tipoAjuste === 'entrada' ? 'Entrada' : 'Salida'} por ajuste — ${motivo}. ${observaciones}`,
      });

      // Registro de ajuste
      const ajusteRef = doc(collection(db, 'ajustes'));
      batch.set(ajusteRef, {
        articuloId,
        codigo:      articuloSel?.codigo,
        descripcion: articuloSel?.descripcion,
        tipoAjuste,
        cantidad:    cantNum,
        motivo,
        observaciones,
        usuario:     userCode,
        fecha:       Timestamp.now(),
        fechaCreacion: serverTimestamp(),
      });

      await batch.commit();
      toast('Ajuste registrado correctamente', 'success');
      onSaved();
    } catch (err) {
      toast('Error al registrar el ajuste: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const listMotivos = motivos.length > 0 ? motivos : FALLBACK_MOTIVOS;

  return (
    <div className="modal-overlay">
      <div className="modal modal-md">
        <div className="modal-header">
          <h3 className="card-title">Nuevo Ajuste de Inventario</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="form-group">
            <label className="form-label required">Artículo</label>
            <select className="form-control" value={articuloId} onChange={e => handleArticulo(e.target.value)}>
              <option value="">Selecciona un artículo...</option>
              {articulos.map(a => (
                <option key={a.id} value={a.id}>{a.codigo} — {a.descripcion}</option>
              ))}
            </select>
          </div>

          {articuloSel && (
            <div className="alert alert-info" style={{ padding: '10px 14px' }}>
              Stock actual: <strong>{articuloSel.stock || 0} {articuloSel.unidad || 'pz'}</strong>
            </div>
          )}

          <div className="form-group">
            <label className="form-label">Tipo de ajuste</label>
            <div style={{ display: 'flex', gap: 16 }}>
              {['entrada', 'salida'].map(t => (
                <label key={t} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="radio" checked={tipoAjuste === t} onChange={() => setTipoAjuste(t)} />
                  <span style={{ fontWeight: 600 }}>
                    {t === 'entrada' ? '⬆ Entrada' : '⬇ Salida'}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Cantidad</label>
              <input className="form-control" type="number" min="0.01" step="0.01"
                value={cantidad} onChange={e => setCantidad(e.target.value)}
                placeholder="0" />
            </div>
            <div className="form-group">
              <label className="form-label required">Motivo</label>
              <select className="form-control" value={motivo} onChange={e => setMotivo(e.target.value)}>
                {listMotivos.map(m => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label">Observaciones adicionales</label>
            <textarea className="form-control" rows={2}
              value={observaciones} onChange={e => setObservaciones(e.target.value)}
              placeholder="Notas del ajuste..." />
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleGuardar} disabled={loading}>
            {loading
              ? <div className="spinner" style={{ width: 16, height: 16 }} />
              : <><Check size={16} /> Registrar Ajuste</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AjustesInventario() {
  const [ajustes, setAjustes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState(false);
  const { can } = useAuth();

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(collection(db, 'ajustes'), orderBy('fecha', 'desc')));
    setAjustes(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Ajustes de Inventario</h1>
          <p className="page-subtitle">Correcciones manuales de stock</p>
        </div>
        {can('create') && (
          <button className="btn btn-primary" onClick={() => setModal(true)}>
            <Plus size={18} /> Nuevo Ajuste
          </button>
        )}
      </div>

      <div className="card">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : ajustes.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Sliders size={28} /></div>
            <h3>No hay ajustes registrados</h3>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Artículo</th>
                  <th>Tipo</th>
                  <th>Cantidad</th>
                  <th>Motivo</th>
                  <th>Usuario</th>
                </tr>
              </thead>
              <tbody>
                {ajustes.map(a => {
                  const fecha = a.fecha?.toDate ? a.fecha.toDate() : new Date();
                  return (
                    <tr key={a.id}>
                      <td style={{ fontSize: '0.8rem' }}>{format(fecha, 'dd/MM/yyyy HH:mm')}</td>
                      <td>
                        <div style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                          {a.codigo}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                          {a.descripcion}
                        </div>
                      </td>
                      <td>
                        <span className={`badge ${a.tipoAjuste === 'entrada' ? 'badge-success' : 'badge-danger'}`}>
                          {a.tipoAjuste === 'entrada' ? '⬆ Entrada' : '⬇ Salida'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>{a.cantidad}</td>
                      <td style={{ fontSize: '0.875rem' }}>{a.motivo}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{a.usuario}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <NuevoAjusteModal
          onClose={() => setModal(false)}
          onSaved={() => { setModal(false); load(); }}
        />
      )}
    </div>
  );
}
