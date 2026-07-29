import { useState, useEffect } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, updateDoc, doc,
  serverTimestamp, query, orderBy, where, Timestamp,
  writeBatch, increment
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { nextFolio } from '../../utils/firestore';
import {
  Plus, Search, X, ShoppingCart, Trash2, Eye, Check, Percent, Tag
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

/* ─── Helpers de cálculo de descuento ───────────────────── */
function calcLineTotal(cantidad, costo, descuento, descTipo) {
  const cant  = parseFloat(cantidad) || 0;
  const cost  = parseFloat(costo) || 0;
  const desc  = parseFloat(descuento) || 0;
  const bruto = cant * cost;
  if (desc <= 0) return { bruto, descMonto: 0, neto: bruto };
  const descMonto = descTipo === '%' ? bruto * (desc / 100) : Math.min(desc, bruto);
  return { bruto, descMonto, neto: bruto - descMonto };
}

function calcDocDiscount(subtotalNeto, descDoc, descDocTipo) {
  const neto = parseFloat(subtotalNeto) || 0;
  const desc = parseFloat(descDoc) || 0;
  if (desc <= 0) return 0;
  return descDocTipo === '%' ? neto * (desc / 100) : Math.min(desc, neto);
}

/* ─── Buscador de artículos ──────────────────────────────── */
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
    } else setOpen(false);
  };

  const select = (art) => {
    setQ('');
    setOpen(false);
    onSelect(art);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input className="form-control" value={q}
        onChange={e => handleInput(e.target.value)}
        onFocus={() => q.length >= 1 && setOpen(results.length > 0)}
        placeholder="Escribe el código o descripción del artículo..." />
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 100,
          background: 'var(--color-surface)', border: '1px solid var(--color-border)',
          borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-lg)',
          maxHeight: 220, overflowY: 'auto',
        }}>
          {results.map(a => (
            <div key={a.id} onClick={() => select(a)}
              style={{
                padding: '10px 14px', cursor: 'pointer',
                borderBottom: '1px solid var(--color-border-light)',
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-surface-2)'}
              onMouseLeave={e => e.currentTarget.style.background = ''}>
              <div>
                <span style={{ fontWeight: 700, color: 'var(--color-primary)', fontFamily: 'monospace' }}>{a.codigo}</span>
                {' — '}
                <span style={{ fontSize: '0.875rem' }}>{a.descripcion}</span>
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Stock: {a.stock || 0}</span>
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
  const [proveedor, setProveedor]     = useState('');
  const [proveedorId, setProveedorId] = useState('');
  const [comentarios, setComentarios] = useState('');
  const [fecha, setFecha]             = useState(format(new Date(), 'yyyy-MM-dd'));
  const [lineas, setLineas]           = useState([]);
  const [loading, setLoading]         = useState(false);

  // Descuento a nivel de documento
  const [descDoc, setDescDoc]         = useState('');
  const [descDocTipo, setDescDocTipo] = useState('%');

  useEffect(() => {
    getDocs(query(collection(db, 'socios'), where('activo', '!=', false)))
      .then(snap => {
        const provs = snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(s => s.tipo === 'proveedor' || s.tipo === 'ambos');
        setProveedores(provs);
      });
  }, []);

  const addArticulo = (art) => {
    const index = lineas.findIndex(l => l.articuloId === art.id);
    if (index > -1) {
      setLineas(l => {
        const copy = [...l];
        const newCant = (parseFloat(copy[index].cantidad) || 0) + 1;
        copy[index].cantidad = newCant;
        const calc = calcLineTotal(newCant, copy[index].costo, copy[index].descuento, copy[index].descuentoTipo);
        copy[index].bruto    = calc.bruto;
        copy[index].descMonto = calc.descMonto;
        copy[index].total    = calc.neto;
        return copy;
      });
    } else {
      const cst = art.precioCompra || 0;
      setLineas(l => [...l, {
        articuloId: art.id,
        codigo: art.codigo,
        descripcion: art.descripcion,
        cantidad: 1,
        costo: cst,
        descuento: 0,
        descuentoTipo: '%',
        bruto: cst,
        descMonto: 0,
        total: cst,
      }]);
    }
  };

  const removeLinea = (i) => setLineas(l => l.filter((_, idx) => idx !== i));

  const updateLinea = (i, field, value) => {
    setLineas(l => {
      const copy = [...l];
      copy[i] = { ...copy[i], [field]: value };
      const calc = calcLineTotal(copy[i].cantidad, copy[i].costo, copy[i].descuento, copy[i].descuentoTipo);
      copy[i].bruto    = calc.bruto;
      copy[i].descMonto = calc.descMonto;
      copy[i].total    = calc.neto;
      return copy;
    });
  };

  // Cálculos
  const subtotalBruto    = lineas.reduce((s, l) => s + (l.bruto || 0), 0);
  const descuentoLineas  = lineas.reduce((s, l) => s + (l.descMonto || 0), 0);
  const subtotalNeto     = lineas.reduce((s, l) => s + (l.total || 0), 0);
  const descuentoDocMonto = calcDocDiscount(subtotalNeto, descDoc, descDocTipo);
  const totalFinal       = subtotalNeto - descuentoDocMonto;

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

      const compraRef = doc(collection(db, 'compras'));
      batch.set(compraRef, {
        folio,
        fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
        proveedorId,
        proveedorNombre: proveedor,
        comentarios,
        subtotalBruto,
        descuentoLineas,
        subtotalNeto,
        descDocValor:  parseFloat(descDoc) || 0,
        descDocTipo,
        descuentoDoc:  descuentoDocMonto,
        total:         totalFinal,
        cancelado: false,
        creadoPor: user?.codigo || user?.email || 'Sistema',
        fechaCreacion: serverTimestamp(),
      });

      for (const linea of lineas) {
        const lineaRef = doc(collection(db, `compras/${compraRef.id}/detalle`));
        batch.set(lineaRef, {
          articuloId:   linea.articuloId,
          codigo:       linea.codigo,
          descripcion:  linea.descripcion,
          cantidad:     parseFloat(linea.cantidad),
          costo:        parseFloat(linea.costo),
          descuento:    parseFloat(linea.descuento) || 0,
          descuentoTipo: linea.descuentoTipo,
          descMonto:    linea.descMonto || 0,
          bruto:        linea.bruto || 0,
          total:        linea.total,
        });

        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, {
          stock: increment(parseFloat(linea.cantidad)),
          precioCompra: parseFloat(linea.costo),
        });

        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Compra', folio, documentoId: compraRef.id,
          articuloId: linea.articuloId, codigo: linea.codigo,
          descripcion: linea.descripcion, cantidad: parseFloat(linea.cantidad),
          fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
          usuario: user?.codigo || user?.email || 'Sistema', observaciones: `Compra ${folio} — ${proveedor}`,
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
          {/* Encabezado */}
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-body">
              <div className="form-row-3">
                <div className="form-group">
                  <label className="form-label required">Proveedor</label>
                  <select className="form-control" value={proveedorId}
                    onChange={e => {
                      const p = proveedores.find(x => x.id === e.target.value);
                      setProveedorId(e.target.value);
                      setProveedor(p?.nombre || '');
                    }}>
                    <option value="">Selecciona un proveedor...</option>
                    {proveedores.map(p => (
                      <option key={p.id} value={p.id}>{p.codigo} — {p.nombre}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label required">Fecha</label>
                  <input className="form-control" type="date" value={fecha}
                    onChange={e => setFecha(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Comentarios</label>
                  <input className="form-control" value={comentarios}
                    onChange={e => setComentarios(e.target.value)}
                    placeholder="Referencia, factura, etc." />
                </div>
              </div>
            </div>
          </div>

          {/* Buscador */}
          <div style={{ marginBottom: 16 }}>
            <label className="form-label" style={{ marginBottom: 6 }}>Agregar artículo a la compra</label>
            <ArticuloBuscador onSelect={addArticulo} />
          </div>

          {/* Detalle con descuentos */}
          {lineas.length > 0 && (
            <>
              <div className="table-wrapper" style={{ marginBottom: 12 }}>
                <table className="detail-table">
                  <thead>
                    <tr>
                      <th style={{ width: 120 }}>Código</th>
                      <th>Descripción</th>
                      <th style={{ width: 90 }}>Cantidad</th>
                      <th style={{ width: 110 }}>Costo Unit.</th>
                      <th style={{ width: 70 }}>Tipo D.</th>
                      <th style={{ width: 90 }}>Descuento</th>
                      <th style={{ width: 110 }}>Total</th>
                      <th style={{ width: 36 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, i) => (
                      <tr key={i}>
                        <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-accent)' }}>
                          {l.codigo}
                          {l.descMonto > 0 && (
                            <div className="discount-badge" style={{ marginTop: 2 }}>
                              <Tag size={8} />
                              {l.descuentoTipo === '%' ? `${l.descuento}%` : `$${parseFloat(l.descuento).toFixed(2)}`}
                            </div>
                          )}
                        </td>
                        <td>
                          <input className="form-control" value={l.descripcion}
                            onChange={e => updateLinea(i, 'descripcion', e.target.value)}
                            placeholder="Descripción..." />
                        </td>
                        <td>
                          <input className="form-control" type="number" min="0.01" step="0.01"
                            value={l.cantidad} onChange={e => updateLinea(i, 'cantidad', e.target.value)} />
                        </td>
                        <td>
                          <input className="form-control" type="number" min="0.01" step="0.01"
                            value={l.costo} onChange={e => updateLinea(i, 'costo', e.target.value)} />
                        </td>
                        <td>
                          <select className="form-control" value={l.descuentoTipo}
                            onChange={e => updateLinea(i, 'descuentoTipo', e.target.value)}>
                            <option value="%">%</option>
                            <option value="$">$</option>
                          </select>
                        </td>
                        <td>
                          <input className="form-control" type="number" min="0" step="0.01"
                            value={l.descuento} onChange={e => updateLinea(i, 'descuento', e.target.value)}
                            placeholder="0" />
                        </td>
                        <td style={{ fontWeight: 700, color: 'var(--color-text)' }}>
                          {fmt(l.total)}
                          {l.descMonto > 0 && (
                            <div style={{ fontSize: '0.7rem', color: 'var(--color-danger)', fontWeight: 400 }}>
                              -{fmt(l.descMonto)}
                            </div>
                          )}
                        </td>
                        <td>
                          <button className="btn-icon btn-sm" style={{ color: 'var(--color-danger)' }}
                            onClick={() => removeLinea(i)}>
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Descuento sobre documento */}
              <div className="discount-section">
                <div style={{ fontWeight: 600, fontSize: '0.875rem', color: 'var(--color-accent)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Percent size={14} /> Descuento sobre documento
                </div>
                <div className="discount-inline">
                  <select className="form-control" style={{ width: 80 }} value={descDocTipo}
                    onChange={e => setDescDocTipo(e.target.value)}>
                    <option value="%">Porcentaje (%)</option>
                    <option value="$">Monto fijo ($)</option>
                  </select>
                  <input className="form-control" type="number" min="0" step="0.01"
                    style={{ width: 120 }} value={descDoc}
                    onChange={e => setDescDoc(e.target.value)}
                    placeholder={descDocTipo === '%' ? 'Ej: 5' : 'Ej: 50.00'} />
                  {descuentoDocMonto > 0 && (
                    <span style={{ fontSize: '0.875rem', color: 'var(--color-danger)', fontWeight: 600 }}>
                      = -{fmt(descuentoDocMonto)} de descuento
                    </span>
                  )}
                </div>
              </div>

              {/* Totales */}
              <div className="totals-box">
                <div className="total-row">
                  <span>Subtotal bruto</span><span>{fmt(subtotalBruto)}</span>
                </div>
                {descuentoLineas > 0 && (
                  <div className="total-row" style={{ color: 'var(--color-danger)' }}>
                    <span>Desc. en líneas</span><span>-{fmt(descuentoLineas)}</span>
                  </div>
                )}
                {descuentoLineas > 0 && (
                  <div className="total-row">
                    <span>Subtotal neto</span><span>{fmt(subtotalNeto)}</span>
                  </div>
                )}
                {descuentoDocMonto > 0 && (
                  <div className="total-row" style={{ color: 'var(--color-danger)' }}>
                    <span>Desc. documento {descDocTipo === '%' ? `(${descDoc}%)` : ''}</span>
                    <span>-{fmt(descuentoDocMonto)}</span>
                  </div>
                )}
                <div className="total-row">
                  <span className="total-main">TOTAL</span>
                  <span className="total-main">{fmt(totalFinal)}</span>
                </div>
                {(descuentoLineas + descuentoDocMonto) > 0 && (
                  <div className="total-row" style={{ fontSize: '0.8rem', color: 'var(--color-success)' }}>
                    <span>Ahorro total</span>
                    <span style={{ fontWeight: 700 }}>{fmt(descuentoLineas + descuentoDocMonto)}</span>
                  </div>
                )}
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

/* ─── Modal detalle compra ───────────────────────────────── */
function DetalleCompraModal({ compra, onClose, onCancelled }) {
  const [lineas, setLineas] = useState([]);
  const [cancelling, setCancelling] = useState(false);
  const { fmt } = useConfig();
  const { can, user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    getDocs(collection(db, `compras/${compra.id}/detalle`))
      .then(snap => setLineas(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [compra.id]);

  const handleCancelar = async () => {
    if (!window.confirm(`¿Seguro que deseas cancelar la compra ${compra.folio}? Esto restará los artículos del inventario.`)) return;
    setCancelling(true);
    try {
      const batch = writeBatch(db);
      const compraRef = doc(db, 'compras', compra.id);
      batch.update(compraRef, { cancelado: true, fechaCancelacion: serverTimestamp(), canceladoPor: user?.email });

      for (const linea of lineas) {
        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, { stock: increment(-parseFloat(linea.cantidad)) });
        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Ajuste', folio: compra.folio, documentoId: compra.id,
          articuloId: linea.articuloId, codigo: linea.codigo,
          descripcion: linea.descripcion, cantidad: -parseFloat(linea.cantidad),
          fecha: Timestamp.now(), usuario: user?.email,
          observaciones: `Cancelación de Compra ${compra.folio}`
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
              {format(fecha, "dd 'de' MMMM yyyy", { locale: es })} — {compra.proveedorNombre}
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
                  <th>Cantidad</th><th>Costo</th>
                  <th>Descuento</th><th>Total</th>
                </tr>
              </thead>
              <tbody>
                {lineas.map(l => {
                  const descMonto = l.descMonto || 0;
                  return (
                    <tr key={l.id}>
                      <td style={{ fontFamily: 'monospace', color: 'var(--color-accent)', fontWeight: 700 }}>{l.codigo}</td>
                      <td>{l.descripcion}</td>
                      <td>{l.cantidad}</td>
                      <td>{fmt(l.costo)}</td>
                      <td>
                        {descMonto > 0 ? (
                          <div>
                            <span className="discount-badge">
                              {l.descuentoTipo === '%' ? `${l.descuento}%` : `$${parseFloat(l.descuento).toFixed(2)}`}
                            </span>
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-danger)' }}>-{fmt(descMonto)}</div>
                          </div>
                        ) : <span style={{ color: 'var(--color-text-muted)' }}>—</span>}
                      </td>
                      <td style={{ fontWeight: 700 }}>{fmt(l.total)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="totals-box">
            {(compra.subtotalBruto || 0) > (compra.total || 0) && (
              <>
                <div className="total-row"><span>Subtotal</span><span>{fmt(compra.subtotalBruto)}</span></div>
                {(compra.descuentoLineas || 0) > 0 && (
                  <div className="total-row" style={{ color: 'var(--color-danger)' }}>
                    <span>Desc. líneas</span><span>-{fmt(compra.descuentoLineas)}</span>
                  </div>
                )}
                {(compra.descuentoDoc || 0) > 0 && (
                  <div className="total-row" style={{ color: 'var(--color-danger)' }}>
                    <span>Desc. documento</span><span>-{fmt(compra.descuentoDoc)}</span>
                  </div>
                )}
              </>
            )}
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
          {compra.cancelado && compra.canceladoPor && (
            <div style={{ marginTop: 8, fontSize: '0.875rem', color: 'var(--color-danger)' }}>
              <strong>Cancelado por:</strong> {compra.canceladoPor}
            </div>
          )}
        </div>
        <div className="modal-footer">
          {can('admin') && !compra.cancelado && (
            <button className="btn btn-danger" onClick={handleCancelar} disabled={cancelling}>
              {cancelling ? <div className="spinner" style={{ width: 16, height: 16 }} /> : 'Cancelar Compra'}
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

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(collection(db, 'compras'), orderBy('fechaCreacion', 'desc')));
    setCompras(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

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
          <input className="form-control" placeholder="Buscar por folio o proveedor..."
            value={search} onChange={e => setSearch(e.target.value)} />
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
                  <th>Estado</th>
                  <th>Descuento</th>
                  <th>Total</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(c => {
                  const fecha = c.fecha?.toDate ? c.fecha.toDate() : new Date();
                  const descTotal = (c.descuentoLineas || 0) + (c.descuentoDoc || 0);
                  return (
                    <tr key={c.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-accent)' }}>
                        {c.folio}
                      </td>
                      <td style={{ fontSize: '0.875rem' }}>{format(fecha, 'dd/MM/yyyy')}</td>
                      <td style={{ fontWeight: 600, fontSize: '0.875rem' }}>{c.proveedorNombre}</td>
                      <td>
                        <span className={`badge ${c.cancelado ? 'badge-danger' : 'badge-success'}`}>
                          {c.cancelado ? 'Cancelada' : 'Completada'}
                        </span>
                      </td>
                      <td>
                        {descTotal > 0 ? (
                          <span className="discount-badge">
                            <Tag size={9} /> -{fmt(descTotal)}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)', fontSize: '0.8rem' }}>—</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 700, color: c.cancelado ? 'var(--color-text-muted)' : 'var(--color-accent)' }}>
                        {fmt(c.total)}
                      </td>
                      <td>
                        <button className="btn-icon btn-sm" title="Ver detalle" onClick={() => setDetalle(c)}>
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
        <NuevaCompraModal onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />
      )}
      {detalle && (
        <DetalleCompraModal compra={detalle} onClose={() => setDetalle(null)} onCancelled={load} />
      )}
    </div>
  );
}
