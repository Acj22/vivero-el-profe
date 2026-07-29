import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, updateDoc, doc, getDoc,
  serverTimestamp, query, orderBy, where, Timestamp,
  writeBatch, increment
} from 'firebase/firestore';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { nextFolio } from '../../utils/firestore';
import {
  Plus, Search, X, ShoppingCart, Trash2, Eye, Check, AlertTriangle
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

const FALLBACK_FORMAS_PAGO = ['Efectivo', 'Transferencia', 'Tarjeta', 'Crédito'];

/* ─── Buscador de artículos ─────────────────────────────── */
function ArticuloBuscador({ onSelect }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [allArts, setAllArts] = useState([]);

  useEffect(() => {
    getDocs(query(collection(db, 'articulos'), where('activo', '!=', false)))
      .then(snap => setAllArts(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, []);

  const handleInput = (val) => {
    setQ(val);
    if (val.length >= 1) {
      const r = allArts.filter(a =>
        a.codigo?.toLowerCase().includes(val.toLowerCase()) ||
        a.descripcion?.toLowerCase().includes(val.toLowerCase())
      ).slice(0, 8);
      setResults(r);
      setOpen(r.length > 0);
    } else {
      setOpen(false);
    }
  };

  const select = (art) => {
    setQ('');
    setOpen(false);
    onSelect(art);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        className="form-control"
        value={q}
        onChange={e => handleInput(e.target.value)}
        onFocus={() => q.length >= 1 && setOpen(results.length > 0)}
        placeholder="Escribe el código o descripción del artículo..."
      />
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
          background: 'var(--color-surface)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
          maxHeight: 220, overflowY: 'auto',
        }}>
          {results.map(a => (
            <div
              key={a.id}
              onClick={() => select(a)}
              style={{
                padding: '10px 14px', cursor: 'pointer',
                borderBottom: '1px solid var(--color-border-light)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-surface-2)'}
              onMouseLeave={e => e.currentTarget.style.background = ''}
            >
              <div>
                <span style={{ fontWeight: 700, color: 'var(--color-primary)', fontFamily: 'monospace' }}>
                  {a.codigo}
                </span>
                {' — '}
                <span style={{ fontSize: '0.875rem' }}>{a.descripcion}</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                Stock: {a.stock || 0}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Modal nueva compra ─────────────────────────────────── */
function NuevaCompraModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { fmt } = useConfig();

  const [proveedores, setProveedores] = useState([]);
  const [formasPago, setFormasPago]   = useState(FALLBACK_FORMAS_PAGO);
  const [formaPago, setFormaPago]     = useState(FALLBACK_FORMAS_PAGO[0]);
  const [proveedor, setProveedor]     = useState('');
  const [proveedorId, setProveedorId] = useState('');
  const [comentarios, setComentarios] = useState('');
  const [fecha, setFecha]             = useState(format(new Date(), 'yyyy-MM-dd'));
  const [lineas, setLineas]           = useState([]);
  const [loading, setLoading]         = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, 'socios'), where('activo', '!=', false)))
      .then(snap => {
        const provs = snap.docs
          .map(d => ({ id: d.id, ...d.data() }))
          .filter(s => s.tipo === 'proveedor' || s.tipo === 'ambos');
        setProveedores(provs);
      });

    getDocs(collection(db, 'catalogos/formas_pago/items'))
      .then(snap => {
        const list = snap.docs.map(d => d.data().nombre).filter(Boolean);
        if (list.length > 0) {
          setFormasPago(list);
          setFormaPago(list[0]);
        }
      }).catch(() => {});
  }, []);

  const addArticulo = (art) => {
    const index = lineas.findIndex(l => l.articuloId === art.id);
    if (index > -1) {
      setLineas(l => {
        const copy = [...l];
        const newCant = (parseFloat(copy[index].cantidad) || 0) + 1;
        copy[index].cantidad = newCant;
        copy[index].total = newCant * (parseFloat(copy[index].costo) || 0);
        return copy;
      });
    } else {
      setLineas(l => [...l, {
        articuloId: art.id,
        codigo: art.codigo,
        descripcion: art.descripcion,
        cantidad: 1,
        costo: art.precioCompra || 0,
        total: art.precioCompra || 0
      }]);
    }
  };

  const removeLinea = (i) => setLineas(l => l.filter((_, idx) => idx !== i));

  const updateLinea = (i, field, value) => {
    setLineas(l => {
      const copy = [...l];
      copy[i] = { ...copy[i], [field]: value };
      const cant  = parseFloat(copy[i].cantidad) || 0;
      const costo = parseFloat(copy[i].costo)    || 0;
      copy[i].total = cant * costo;
      return copy;
    });
  };

  const subtotal = lineas.reduce((s, l) => s + (l.total || 0), 0);

  const handleGuardar = async () => {
    if (!proveedor) { toast('Selecciona un proveedor', 'warning'); return; }
    if (lineas.length === 0) { toast('Agrega al menos un artículo a la compra', 'warning'); return; }
    if (lineas.some(l => !l.articuloId || !l.cantidad || !l.costo)) {
      toast('Completa todas las cantidades y costos de las líneas', 'warning');
      return;
    }
    if (lineas.some(l => (parseFloat(l.costo) || 0) <= 0)) {
      toast('No se permiten líneas de compra con costo de 0 o menor', 'warning');
      return;
    }

    setLoading(true);
    try {
      const folio = await nextFolio('compras');
      const batch = writeBatch(db);
      const userCode = user?.codigo || user?.nombre || user?.email || 'Sistema';

      const compraRef = doc(collection(db, 'compras'));
      batch.set(compraRef, {
        folio,
        fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
        proveedorId,
        proveedorNombre: proveedor,
        formaPago,
        comentarios,
        subtotal,
        total: subtotal,
        cancelado: false,
        creadoPor: userCode,
        fechaCreacion: serverTimestamp(),
      });

      for (const linea of lineas) {
        const lineaRef = doc(collection(db, `compras/${compraRef.id}/detalle`));
        batch.set(lineaRef, {
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    parseFloat(linea.cantidad),
          costo:       parseFloat(linea.costo),
          total:       linea.total,
        });

        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, { stock: increment(parseFloat(linea.cantidad)), precioCompra: parseFloat(linea.costo) });

        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Compra',
          folio,
          documentoId: compraRef.id,
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    parseFloat(linea.cantidad),
          fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
          usuario: userCode,
          observaciones: `Compra ${folio} — ${proveedor} (${formaPago})`,
        });
      }

      await batch.commit();
      toast(`Compra ${folio} registrada correctamente`, 'success');
      onSaved();
    } catch (err) {
      console.error(err);
      toast('Error al guardar la compra: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-xl">
        <div className="modal-header">
          <h3 className="card-title">Nueva Compra</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label required">Proveedor</label>
                  <select
                    className="form-control"
                    value={proveedorId}
                    onChange={e => {
                      const p = proveedores.find(x => x.id === e.target.value);
                      setProveedorId(e.target.value);
                      setProveedor(p?.nombre || '');
                    }}
                  >
                    <option value="">Selecciona un proveedor...</option>
                    {proveedores.map(p => (
                      <option key={p.id} value={p.id}>{p.codigo} — {p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label required">Fecha</label>
                  <input className="form-control" type="date"
                    value={fecha}
                    onChange={e => setFecha(e.target.value)} />
                </div>
              </div>

              <div className="form-row" style={{ marginTop: 12 }}>
                <div className="form-group">
                  <label className="form-label required">Forma de Pago</label>
                  <select
                    className="form-control"
                    value={formaPago}
                    onChange={e => setFormaPago(e.target.value)}
                  >
                    {formasPago.map(fp => <option key={fp} value={fp}>{fp}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Comentarios</label>
                  <input className="form-control"
                    value={comentarios}
                    onChange={e => setComentarios(e.target.value)}
                    placeholder="Referencia, número de factura, etc." />
                </div>
              </div>
            </div>
          </div>

          <div style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ marginBottom: 6 }}>Agregar artículo a la compra</label>
            <ArticuloBuscador onSelect={addArticulo} />
          </div>

          {lineas.length > 0 && (
            <>
              <div className="table-wrapper" style={{ marginBottom: 12 }}>
                <table className="detail-table">
                  <thead>
                    <tr>
                      <th style={{ width: 140 }}>Código</th>
                      <th>Descripción</th>
                      <th style={{ width: 100 }}>Cantidad</th>
                      <th style={{ width: 120 }}>Costo Unit.</th>
                      <th style={{ width: 120 }}>Total</th>
                      <th style={{ width: 48 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                          {l.codigo}
                        </td>
                        <td>
                          <input
                            className="form-control"
                            value={l.descripcion}
                            onChange={e => updateLinea(i, 'descripcion', e.target.value)}
                            placeholder="Descripción..."
                          />
                        </td>
                        <td>
                          <input
                            className="form-control"
                            type="number" min="0.01" step="0.01"
                            value={l.cantidad}
                            onChange={e => updateLinea(i, 'cantidad', e.target.value)}
                            placeholder="0"
                          />
                        </td>
                        <td>
                          <input
                            className="form-control"
                            type="number" min="0.01" step="0.01"
                            value={l.costo}
                            onChange={e => updateLinea(i, 'costo', e.target.value)}
                            placeholder="0.00"
                          />
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                          {fmt(l.total)}
                        </td>
                        <td>
                          <button className="btn-icon btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={() => removeLinea(i)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="totals-box">
                <div className="total-row">
                  <span>Subtotal</span>
                  <span>{fmt(subtotal)}</span>
                </div>
                <div className="total-row">
                  <span className="total-main">TOTAL</span>
                  <span className="total-main">{fmt(subtotal)}</span>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleGuardar} disabled={loading || lineas.length === 0}>
            {loading
              ? <div className="spinner" style={{ width: 16, height: 16 }} />
              : <><Check size={16} /> Registrar Compra</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal detalle compra (con Opción de Cancelar y Motivo Obligatorio) ─── */
function DetalleCompraModal({ compra, onClose, onCancelled }) {
  const [lineas, setLineas] = useState([]);
  const [cancelling, setCancelling] = useState(false);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [motivoCancelacion, setMotivoCancelacion] = useState('');
  const { fmt } = useConfig();
  const { can, user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    getDocs(collection(db, `compras/${compra.id}/detalle`))
      .then(snap => setLineas(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [compra.id]);

  const handleConfirmarCancelar = async () => {
    if (!motivoCancelacion.trim()) {
      toast('Debes ingresar el motivo de cancelación', 'warning');
      return;
    }

    setCancelling(true);
    try {
      const userCode = user?.codigo || user?.nombre || user?.email || 'Sistema';

      // 1. Validar que no deje el stock en negativo
      for (const linea of lineas) {
        const artSnap = await getDoc(doc(db, 'articulos', linea.articuloId));
        if (artSnap.exists()) {
          const currentStock = artSnap.data().stock || 0;
          const delta = parseFloat(linea.cantidad);
          if (currentStock - delta < 0) {
            toast(`Imposible cancelar: El artículo "${linea.codigo}" se quedaría en stock negativo (Actual: ${currentStock}, A restar: ${delta}).`, 'error');
            setCancelling(false);
            return;
          }
        }
      }

      const batch = writeBatch(db);

      // 2. Marcar como cancelada con motivo
      const compraRef = doc(db, 'compras', compra.id);
      batch.update(compraRef, {
        cancelado: true,
        motivoCancelacion: motivoCancelacion.trim(),
        fechaCancelacion: serverTimestamp(),
        canceladoPor: userCode
      });

      // 3. Revertir stock de cada artículo y generar movimiento
      for (const linea of lineas) {
        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, { stock: increment(-parseFloat(linea.cantidad)) });

        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Ajuste',
          folio: compra.folio,
          documentoId: compra.id,
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    -parseFloat(linea.cantidad),
          fecha:       Timestamp.now(),
          usuario:     userCode,
          observaciones: `Cancelación de Compra ${compra.folio} — Motivo: ${motivoCancelacion.trim()}`
        });
      }

      await batch.commit();
      toast(`Compra ${compra.folio} cancelada exitosamente`, 'success');
      if (onCancelled) onCancelled();
      onClose();
    } catch (e) {
      toast('Error al cancelar compra: ' + e.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const fecha = compra.fecha?.toDate ? compra.fecha.toDate() : new Date();

  return (
    <div className="modal-overlay">
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              Compra {compra.folio}
              {compra.cancelado && <span className="badge badge-danger">Cancelado</span>}
            </h3>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
              {format(fecha, "dd 'de' MMMM yyyy", { locale: es })} — {compra.proveedorNombre} ({compra.formaPago || 'Efectivo'})
            </div>
          </div>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="table-wrapper">
            <table className="detail-table">
              <thead>
                <tr>
                  <th>Código</th><th>Descripción</th>
                  <th>Cantidad</th><th>Costo</th><th>Total</th>
                </tr>
              </thead>
              <tbody>
                {lineas.map(l => (
                  <tr key={l.id}>
                    <td style={{ fontFamily: 'monospace', color: 'var(--color-primary)', fontWeight: 700 }}>
                      {l.codigo}
                    </td>
                    <td>{l.descripcion}</td>
                    <td>{l.cantidad}</td>
                    <td>{fmt(l.costo)}</td>
                    <td style={{ fontWeight: 700 }}>{fmt(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="totals-box">
            <div className="total-row">
              <span>Forma de Pago:</span>
              <span style={{ fontWeight: 600 }}>{compra.formaPago || 'Efectivo'}</span>
            </div>
            <div className="total-row">
              <span className="total-main">TOTAL</span>
              <span className="total-main">{fmt(compra.total)}</span>
            </div>
          </div>

          {compra.comentarios && (
            <div style={{ marginTop: 12, fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
              <strong>Comentarios:</strong> {compra.comentarios}
            </div>
          )}
          {compra.cancelado && (
            <div style={{ marginTop: 12, padding: 12, borderRadius: 8, background: 'var(--color-danger-bg)', color: 'var(--color-danger)' }}>
              <div><strong>Documento Cancelado por:</strong> {compra.canceladoPor || 'Admin'}</div>
              <div><strong>Motivo de Cancelación:</strong> {compra.motivoCancelacion || 'No especificado'}</div>
            </div>
          )}

          {/* Cuadro emergente de motivo de cancelación */}
          {showCancelPrompt && (
            <div style={{
              marginTop: 16, padding: 16, borderRadius: 8,
              border: '1px solid var(--color-danger)', background: 'var(--color-surface-2)'
            }}>
              <label className="form-label required" style={{ color: 'var(--color-danger)', fontWeight: 700 }}>
                Motivo de cancelación (Obligatorio)
              </label>
              <textarea
                className="form-control"
                rows={2}
                value={motivoCancelacion}
                onChange={e => setMotivoCancelacion(e.target.value)}
                placeholder="Ingresa la razón de la cancelación..."
              />
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 12 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => setShowCancelPrompt(false)}>
                  Atrás
                </button>
                <button className="btn btn-danger btn-sm" onClick={handleConfirmarCancelar} disabled={cancelling}>
                  {cancelling ? <div className="spinner" style={{ width: 14, height: 14 }} /> : 'Confirmar Cancelación'}
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer">
          {can('admin') && !compra.cancelado && !showCancelPrompt && (
            <button className="btn btn-danger" onClick={() => setShowCancelPrompt(true)}>
              Cancelar Compra
            </button>
          )}
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

/* ─── Módulo principal Compras ───────────────────────────── */
export default function Compras() {
  const [compras, setCompras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]  = useState('');
  const [modal, setModal]    = useState(null);
  const [detalle, setDetalle] = useState(null);
  const { fmt } = useConfig();
  const { can } = useAuth();
  const location = useLocation();

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(
      collection(db, 'compras'),
      orderBy('fechaCreacion', 'desc')
    ));
    const list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    setCompras(list);

    // Si viene redirigido desde el Buscador Global del Navbar
    if (location.state?.openId) {
      const match = list.find(c => c.id === location.state.openId || c.folio === location.state.openId);
      if (match) setDetalle(match);
    }

    setLoading(false);
  };

  useEffect(() => { load(); }, [location.state]);

  const filtered = compras.filter(c =>
    c.folio?.toLowerCase().includes(search.toLowerCase()) ||
    c.proveedorNombre?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Compras</h1>
          <p className="page-subtitle">Registro de compras a proveedores</p>
        </div>
        {can('buy') && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus size={18} /> Nueva Compra
          </button>
        )}
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 360 }}>
          <Search size={16} />
          <input className="form-control"
            placeholder="Buscar por folio o proveedor..."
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
            <div className="empty-state-icon"><ShoppingCart size={28} /></div>
            <h3>No hay compras registradas</h3>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Fecha</th>
                  <th>Proveedor</th>
                  <th>Forma de Pago</th>
                  <th>Estado</th>
                  <th>Total</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const fecha = c.fecha?.toDate ? c.fecha.toDate() : new Date();
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-accent)' }}>
                        {c.folio}
                      </td>
                      <td style={{ fontSize: '0.875rem' }}>
                        {format(fecha, 'dd/MM/yyyy')}
                      </td>
                      <td style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.proveedorNombre}</td>
                      <td>
                        <span className="badge badge-info">{c.formaPago || 'Efectivo'}</span>
                      </td>
                      <td>
                        <span className={`badge ${c.cancelado ? 'badge-danger' : 'badge-success'}`}>
                          {c.cancelado ? 'Cancelada' : 'Completada'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: c.cancelado ? 'var(--color-text-muted)' : 'var(--color-accent)' }}>
                        {fmt(c.total)}
                      </td>
                      <td>
                        <button className="btn-icon btn-sm" title="Ver detalle"
                          onClick={() => setDetalle(c)}>
                          <Eye size={15} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal === 'new' && (
        <NuevaCompraModal
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}
      {detalle && (
        <DetalleCompraModal
          compra={detalle}
          onClose={() => setDetalle(null)}
          onCancelled={load}
        />
      )}
    </div>
  );
}
