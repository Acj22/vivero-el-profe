import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, doc, addDoc,
  serverTimestamp, query, orderBy, where, Timestamp,
  writeBatch, increment
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { nextFolio } from '../../utils/firestore';
import {
  Plus, Search, X, Trash2, Eye,
  Printer, Check
} from 'lucide-react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

/* ─── Buscador artículos (Optimizado) ───────────────────── */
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
      <input
        className="form-control"
        value={q}
        onChange={e => handleInput(e.target.value)}
        onFocus={() => q.length >= 1 && setOpen(results.length > 0)}
        placeholder="Escribe el código o descripción para buscar..."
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
                display: 'flex', justifyContent: 'space-between',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'var(--color-surface-2)'}
              onMouseLeave={e => e.currentTarget.style.background = ''}
            >
              <div>
                <span style={{ fontWeight: 700, color: 'var(--color-primary)', fontFamily: 'monospace' }}>
                  {a.codigo}
                </span>
                {' — '}{a.descripcion}
              </div>
              <span className={`badge ${
                (a.stock || 0) === 0 ? 'badge-danger'
                : (a.stock || 0) <= (a.stockMinimo || 5) ? 'badge-warning'
                : 'badge-success'
              }`}>
                {a.stock || 0} en existencia
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ─── Ticket de impresión ────────────────────────────────── */
function TicketModal({ venta, lineas, config, onClose }) {
  const ticketRef = useRef();
  const fecha = venta.fecha?.toDate ? venta.fecha.toDate() : new Date();

  const handlePrint = () => {
    const w = window.open('', '_blank', 'width=400,height=600');
    w.document.write(`
      <html><head>
        <title>Ticket ${venta.folio}</title>
        <style>
          body { font-family: 'Courier New', monospace; width: 300px; margin: 0 auto; font-size: 12px; }
          .center { text-align: center; }
          .bold { font-weight: bold; }
          hr { border: none; border-top: 1px dashed #000; margin: 6px 0; }
          .row { display: flex; justify-content: space-between; margin-bottom: 2px; }
          .total { font-size: 14px; font-weight: bold; }
        </style>
      </head><body>
        <div class="center bold" style="font-size:14px; margin-bottom:4px">
          ${config.nombre || 'Vivero El Profe'}
        </div>
        ${config.direccion ? `<div class="center">${config.direccion}</div>` : ''}
        ${config.telefono ? `<div class="center">Tel: ${config.telefono}</div>` : ''}
        ${config.rfc ? `<div class="center">RFC: ${config.rfc}</div>` : ''}
        <hr/>
        <div class="row"><span>Folio:</span><span>${venta.folio}</span></div>
        <div class="row"><span>Fecha:</span><span>${format(fecha, 'dd/MM/yyyy HH:mm')}</span></div>
        <div class="row"><span>Cliente:</span><span>${venta.clienteNombre || 'Mostrador'}</span></div>
        <hr/>
        ${lineas.map(l => `
          <div class="row">
            <span>${l.codigo} — ${l.descripcion?.substring(0, 20)}</span>
          </div>
          <div class="row">
            <span>&nbsp;&nbsp;${l.cantidad} x $${parseFloat(l.precio).toFixed(2)}</span>
            <span>$${parseFloat(l.total).toFixed(2)}</span>
          </div>
        `).join('')}
        <hr/>
        <div class="row total"><span>TOTAL</span><span>$${parseFloat(venta.total).toFixed(2)}</span></div>
        <hr/>
        <div class="center" style="margin-top:10px">
          ¡Gracias por su compra!<br/>
          Vuelva pronto 🌿
        </div>
      </body></html>
    `);
    w.document.close();
    setTimeout(() => { w.print(); w.close(); }, 300);
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-sm">
        <div className="modal-header">
          <h3 className="card-title">Ticket de Venta</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div ref={ticketRef} className="ticket-preview"
            style={{ border: '1px dashed #ccc', padding: 16 }}>
            <div className="ticket-header">
              <div style={{ fontWeight: 800, fontSize: '1rem' }}>
                {config.nombre || 'Vivero El Profe'}
              </div>
              {config.direccion && <div style={{ fontSize: '0.75rem' }}>{config.direccion}</div>}
              {config.telefono && <div style={{ fontSize: '0.75rem' }}>Tel: {config.telefono}</div>}
              {config.rfc && <div style={{ fontSize: '0.75rem' }}>RFC: {config.rfc}</div>}
            </div>
            <hr className="ticket-divider" />
            <div className="ticket-row"><span>Folio:</span><span>{venta.folio}</span></div>
            <div className="ticket-row"><span>Fecha:</span><span>{format(fecha, 'dd/MM/yyyy HH:mm')}</span></div>
            <div className="ticket-row"><span>Cliente:</span><span>{venta.clienteNombre || 'Mostrador'}</span></div>
            <hr className="ticket-divider" />
            {lineas.map((l, i) => (
              <div key={i}>
                <div style={{ fontSize: '0.75rem', marginBottom: 1 }}>
                  {l.codigo} — {l.descripcion?.substring(0, 22)}
                </div>
                <div className="ticket-row" style={{ paddingLeft: 8 }}>
                  <span>{l.cantidad} x ${parseFloat(l.precio).toFixed(2)}</span>
                  <span>${parseFloat(l.total).toFixed(2)}</span>
                </div>
              </div>
            ))}
            <hr className="ticket-divider" />
            <div className="ticket-row ticket-total">
              <span>TOTAL</span>
              <span>${parseFloat(venta.total).toFixed(2)}</span>
            </div>
            <hr className="ticket-divider" />
            <div className="ticket-footer">
              ¡Gracias por su compra!<br />Vuelva pronto 🌿
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
          <button className="btn btn-primary" onClick={handlePrint}>
            <Printer size={16} /> Imprimir Ticket
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal nueva venta ──────────────────────────────────── */
function NuevaVentaModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const { fmt, config } = useConfig();

  const [clientes, setClientes]     = useState([]);
  const [clienteId, setClienteId]   = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [esMostrador, setEsMostrador] = useState(false);
  const [nombreMostrador, setNombreMostrador] = useState('');
  const [fecha, setFecha]           = useState(format(new Date(), 'yyyy-MM-dd'));
  const [lineas, setLineas]         = useState([]);
  const [loading, setLoading]       = useState(false);
  const [ventaGuardada, setVentaGuardada] = useState(null);
  const [lineasTicket, setLineasTicket]   = useState([]);
  const [showTicket, setShowTicket]       = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, 'socios'), where('activo', '!=', false)))
      .then(snap => {
        setClientes(snap.docs.map(d => ({ id: d.id, ...d.data() }))
          .filter(s => s.tipo === 'cliente' || s.tipo === 'ambos'));
      });
  }, []);

  const addArticulo = (art) => {
    // Si ya está en la lista, aumentar
    const index = lineas.findIndex(l => l.articuloId === art.id);
    if (index > -1) {
      setLineas(l => {
        const copy = [...l];
        const newCant = (parseFloat(copy[index].cantidad) || 0) + 1;
        copy[index].cantidad = newCant;
        copy[index].total = newCant * (parseFloat(copy[index].precio) || 0);
        return copy;
      });
    } else {
      setLineas(l => [...l, {
        articuloId:  art.id,
        codigo:      art.codigo,
        descripcion: art.descripcion,
        stock:       art.stock || 0,
        cantidad:    1,
        precio:      art.precioVenta || 0,
        total:       art.precioVenta || 0,
      }]);
    }
  };

  const updateLinea = (i, field, value) => {
    setLineas(l => {
      const copy = [...l];
      copy[i] = { ...copy[i], [field]: value };
      const cant   = parseFloat(copy[i].cantidad) || 0;
      const precio = parseFloat(copy[i].precio)   || 0;
      copy[i].total = cant * precio;
      return copy;
    });
  };

  const removeLinea = (i) => setLineas(l => l.filter((_, idx) => idx !== i));

  const subtotal = lineas.reduce((s, l) => s + (l.total || 0), 0);

  const handleGuardar = async () => {
    const nombreFinal = esMostrador ? nombreMostrador : clienteNombre;
    if (!esMostrador && !clienteId) { toast('Selecciona un cliente o elige Mostrador', 'warning'); return; }
    if (esMostrador && !nombreMostrador.trim()) { toast('Ingresa el nombre del comprador', 'warning'); return; }
    if (lineas.length === 0) { toast('Agrega al menos un artículo', 'warning'); return; }

    // Validar stock y precios
    for (const l of lineas) {
      if (parseFloat(l.cantidad) > l.stock) {
        toast(`Stock insuficiente para ${l.codigo}. Disponible: ${l.stock}`, 'error');
        return;
      }
      if ((parseFloat(l.precio) || 0) <= 0) {
        toast(`No se permiten artículos con precio de 0 o menor: ${l.codigo}`, 'warning');
        return;
      }
    }

    setLoading(true);
    try {
      const folio = await nextFolio('ventas');
      const batch = writeBatch(db);

      const ventaRef = doc(collection(db, 'ventas'));
      batch.set(ventaRef, {
        folio,
        fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
        clienteId:     esMostrador ? null : clienteId,
        clienteNombre: nombreFinal,
        esMostrador,
        subtotal,
        total: subtotal,
        cancelado: false,
        creadoPor: user?.email,
        fechaCreacion: serverTimestamp(),
      });

      for (const linea of lineas) {
        const lineaRef = doc(collection(db, `ventas/${ventaRef.id}/detalle`));
        batch.set(lineaRef, {
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    parseFloat(linea.cantidad),
          precio:      parseFloat(linea.precio),
          total:       linea.total,
        });

        // Descontar stock
        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, { stock: increment(-parseFloat(linea.cantidad)) });

        // Movimiento
        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Venta',
          folio,
          documentoId: ventaRef.id,
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    -parseFloat(linea.cantidad),
          fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')),
          usuario: user?.email,
          observaciones: `Venta ${folio} — ${nombreFinal}`,
        });
      }

      await batch.commit();

      setVentaGuardada({ id: ventaRef.id, folio, fecha: Timestamp.fromDate(new Date(fecha + 'T12:00:00')), clienteNombre: nombreFinal, total: subtotal });
      setLineasTicket(lineas);
      toast(`Venta ${folio} registrada correctamente`, 'success');
    } catch (err) {
      console.error(err);
      toast('Error al registrar la venta: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  if (ventaGuardada) {
    return (
      <div className="modal-overlay">
        <div className="modal modal-sm">
          <div className="modal-header">
            <h3 className="card-title" style={{ color: 'var(--color-success)' }}>
              ✓ Venta Registrada
            </h3>
          </div>
          <div className="modal-body" style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary)', marginBottom: 8 }}>
              {ventaGuardada.folio}
            </div>
            <p style={{ marginBottom: 20 }}>
              La venta fue registrada exitosamente.<br />
              Total: <strong>{fmt(ventaGuardada.total)}</strong>
            </p>
            <button
              className="btn btn-outline btn-block"
              onClick={() => setShowTicket(true)}
            >
              <Printer size={16} /> Ver Ticket
            </button>
          </div>
          <div className="modal-footer">
            <button className="btn btn-primary btn-block" onClick={onSaved}>Cerrar</button>
          </div>
        </div>
        {showTicket && (
          <TicketModal
            venta={ventaGuardada}
            lineas={lineasTicket}
            config={config}
            onClose={() => setShowTicket(false)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="modal-overlay">
      <div className="modal modal-xl">
        <div className="modal-header">
          <h3 className="card-title">Nueva Venta</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          {/* Encabezado venta */}
          <div className="card" style={{ marginBottom: 20 }}>
            <div className="card-body">
              <div className="form-row">
                <div className="form-group">
                  <label className="form-label">Fecha</label>
                  <input className="form-control" type="date"
                    value={fecha}
                    onChange={e => setFecha(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tipo de venta</label>
                  <div style={{ display: 'flex', gap: 12, marginTop: 6 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input type="radio" checked={!esMostrador}
                        onChange={() => setEsMostrador(false)} />
                      <span style={{ fontSize: '0.875rem' }}>Cliente registrado</span>
                    </label>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input type="radio" checked={esMostrador}
                        onChange={() => setEsMostrador(true)} />
                      <span style={{ fontSize: '0.875rem' }}>Mostrador</span>
                    </label>
                  </div>
                </div>
              </div>

              {esMostrador ? (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label required">Nombre del comprador</label>
                  <input className="form-control"
                    value={nombreMostrador}
                    onChange={e => setNombreMostrador(e.target.value)}
                    placeholder="Nombre o referencia del comprador..." />
                </div>
              ) : (
                <div className="form-group" style={{ marginTop: 12 }}>
                  <label className="form-label required">Cliente</label>
                  <select className="form-control"
                    value={clienteId}
                    onChange={e => {
                      const c = clientes.find(x => x.id === e.target.value);
                      setClienteId(e.target.value);
                      setClienteNombre(c?.nombre || '');
                    }}>
                    <option value="">Selecciona un cliente...</option>
                    {clientes.map(c => (
                      <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Buscador de artículos */}
          <div style={{ marginBottom: 16 }}>
            <div className="form-label" style={{ marginBottom: 6 }}>
              Agregar artículo al detalle de venta
            </div>
            <ArticuloBuscador onSelect={addArticulo} />
          </div>

          {/* Tabla de líneas */}
          {lineas.length > 0 && (
            <>
              <div className="table-wrapper" style={{ marginBottom: 12 }}>
                <table className="detail-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Descripción</th>
                      <th style={{ width: 80 }}>Exist.</th>
                      <th style={{ width: 100 }}>Cantidad</th>
                      <th style={{ width: 120 }}>Precio</th>
                      <th style={{ width: 120 }}>Total</th>
                      <th style={{ width: 40 }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineas.map((l, i) => (
                      <tr key={i}>
                        <td style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--color-primary)' }}>
                          {l.codigo}
                        </td>
                        <td style={{ fontSize: '0.8rem' }}>{l.descripcion}</td>
                        <td>
                          <span className={`badge ${
                            l.stock === 0 ? 'badge-danger'
                            : l.stock <= 5  ? 'badge-warning'
                            : 'badge-success'
                          }`}>
                            {l.stock}
                          </span>
                        </td>
                        <td>
                          <input
                            className="form-control"
                            type="number" min="1" step="1"
                            max={l.stock}
                            value={l.cantidad}
                            onChange={e => updateLinea(i, 'cantidad', e.target.value)}
                          />
                        </td>
                        <td>
                          <input
                            className="form-control"
                            type="number" min="0.01" step="0.01"
                            value={l.precio}
                            onChange={e => updateLinea(i, 'precio', e.target.value)}
                          />
                        </td>
                        <td style={{ fontWeight: 700 }}>{fmt(l.total)}</td>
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
                  <span>Subtotal</span><span>{fmt(subtotal)}</span>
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
          <button className="btn btn-primary" onClick={handleGuardar}
            disabled={loading || lineas.length === 0}>
            {loading
              ? <div className="spinner" style={{ width: 16, height: 16 }} />
              : <><Check size={16} /> Registrar Venta</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal ver detalle + ticket (con Opción de Cancelar) ───── */
function DetalleVentaModal({ venta, onClose, onCancelled }) {
  const [lineas, setLineas] = useState([]);
  const [showTicket, setShowTicket] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const { fmt, config } = useConfig();
  const { can, user } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    getDocs(collection(db, `ventas/${venta.id}/detalle`))
      .then(snap => setLineas(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [venta.id]);

  const handleCancelar = async () => {
    if (!window.confirm(`¿Seguro que deseas cancelar la venta ${venta.folio}? Esto devolverá los artículos al inventario.`)) return;
    setCancelling(true);
    try {
      const batch = writeBatch(db);

      // 1. Marcar venta como cancelada
      const ventaRef = doc(db, 'ventas', venta.id);
      batch.update(ventaRef, {
        cancelado: true,
        fechaCancelacion: serverTimestamp(),
        canceladoPor: user?.email
      });

      // 2. Regresar stock de cada artículo y generar movimiento de entrada
      for (const linea of lineas) {
        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, { stock: increment(parseFloat(linea.cantidad)) });

        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo: 'Ajuste',
          folio: venta.folio,
          documentoId: venta.id,
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad:    parseFloat(linea.cantidad),
          fecha:       Timestamp.now(),
          usuario:     user?.email,
          observaciones: `Cancelación de Venta ${venta.folio}`
        });
      }

      await batch.commit();
      toast(`Venta ${venta.folio} cancelada exitosamente`, 'success');
      if (onCancelled) onCancelled();
      onClose();
    } catch (e) {
      toast('Error al cancelar venta: ' + e.message, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const fecha = venta.fecha?.toDate ? venta.fecha.toDate() : new Date();

  return (
    <div className="modal-overlay">
      <div className="modal modal-lg">
        <div className="modal-header">
          <div>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              Venta {venta.folio}
              {venta.cancelado && <span className="badge badge-danger">Cancelado</span>}
            </h3>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>
              {format(fecha, "dd 'de' MMMM yyyy", { locale: es })} — {venta.clienteNombre || 'Mostrador'}
              {venta.esMostrador && <span className="badge badge-info" style={{ marginLeft: 8 }}>Mostrador</span>}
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
                  <th>Cantidad</th><th>Precio</th><th>Total</th>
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
                    <td>{fmt(l.precio)}</td>
                    <td style={{ fontWeight: 700 }}>{fmt(l.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="totals-box">
            <div className="total-row">
              <span className="total-main">TOTAL</span>
              <span className="total-main">{fmt(venta.total)}</span>
            </div>
          </div>
          {venta.cancelado && venta.canceladoPor && (
            <div style={{ marginTop: 8, fontSize: '0.875rem', color: 'var(--color-danger)' }}>
              <strong>Cancelado por:</strong> {venta.canceladoPor}
            </div>
          )}
        </div>
        <div className="modal-footer">
          {can('admin') && !venta.cancelado && (
            <button className="btn btn-danger" onClick={handleCancelar} disabled={cancelling}>
              {cancelling ? <div className="spinner" style={{ width: 16, height: 16 }} /> : 'Cancelar Venta'}
            </button>
          )}
          <button className="btn btn-secondary" onClick={onClose}>Cerrar</button>
          <button className="btn btn-outline" onClick={() => setShowTicket(true)}>
            <Printer size={16} /> Ver Ticket
          </button>
        </div>
        {showTicket && (
          <TicketModal
            venta={venta}
            lineas={lineas}
            config={config}
            onClose={() => setShowTicket(false)}
          />
        )}
      </div>
    </div>
  );
}

/* ─── Módulo principal Ventas ────────────────────────────── */
export default function Ventas() {
  const [ventas, setVentas]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch]   = useState('');
  const [modal, setModal]     = useState(null);
  const [detalle, setDetalle] = useState(null);
  const { fmt, config } = useConfig();
  const { can } = useAuth();
  const { toast } = useToast();

  const [ticketVenta, setTicketVenta] = useState(null);
  const [ticketLineas, setTicketLineas] = useState([]);
  const [loadingTicket, setLoadingTicket] = useState(false);

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(
      collection(db, 'ventas'),
      orderBy('fechaCreacion', 'desc')
    ));
    setVentas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handlePrintShortcut = async (v) => {
    setLoadingTicket(true);
    try {
      const snap = await getDocs(collection(db, `ventas/${v.id}/detalle`));
      setTicketLineas(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setTicketVenta(v);
    } catch (e) {
      toast('Error al cargar líneas del ticket: ' + e.message, 'error');
    } finally {
      setLoadingTicket(false);
    }
  };

  const filtered = ventas.filter(v =>
    v.folio?.toLowerCase().includes(search.toLowerCase()) ||
    v.clienteNombre?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div>
      {loadingTicket && (
        <div className="loading-overlay">
          <div className="spinner" style={{ width: 48, height: 48 }} />
        </div>
      )}

      <div className="page-header">
        <div>
          <h1 className="page-title">Ventas</h1>
          <p className="page-subtitle">Registro de ventas del vivero</p>
        </div>
        {can('sell') && (
          <button className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus size={18} /> Nueva Venta
          </button>
        )}
      </div>

      <div className="filter-bar">
        <div className="search-box" style={{ flex: 1, maxWidth: 360 }}>
          <Search size={16} />
          <input className="form-control"
            placeholder="Buscar por folio o cliente..."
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
            <div className="empty-state-icon"><Printer size={28} /></div>
            <h3>No hay ventas registradas</h3>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Folio</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Tipo</th>
                  <th>Estado</th>
                  <th>Total</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(v => {
                  const fecha = v.fecha?.toDate ? v.fecha.toDate() : new Date();
                  return (
                    <tr key={v.id}>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                        {v.folio}
                      </td>
                      <td style={{ fontSize: '0.875rem' }}>{format(fecha, 'dd/MM/yyyy')}</td>
                      <td style={{ fontWeight: 600, fontSize: '0.875rem' }}>{v.clienteNombre || '—'}</td>
                      <td>
                        <span className={`badge ${v.esMostrador ? 'badge-warning' : 'badge-info'}`}>
                          {v.esMostrador ? 'Mostrador' : 'Cliente'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${v.cancelado ? 'badge-danger' : 'badge-success'}`}>
                          {v.cancelado ? 'Cancelada' : 'Completada'}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700, color: v.cancelado ? 'var(--color-text-muted)' : 'var(--color-success)' }}>
                        {fmt(v.total)}
                      </td>
                      <td>
                        <div className="table-actions">
                          <button className="btn-icon btn-sm" title="Ver detalle"
                            onClick={() => setDetalle(v)}>
                            <Eye size={15} />
                          </button>
                          <button className="btn-icon btn-sm" title="Imprimir Ticket"
                            onClick={() => handlePrintShortcut(v)}>
                            <Printer size={15} />
                          </button>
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

      {modal === 'new' && (
        <NuevaVentaModal
          onClose={() => setModal(null)}
          onSaved={() => { setModal(null); load(); }}
        />
      )}
      {detalle && (
        <DetalleVentaModal
          venta={detalle}
          onClose={() => setDetalle(null)}
          onCancelled={load}
        />
      )}

      {ticketVenta && (
        <TicketModal
          venta={ticketVenta}
          lineas={ticketLineas}
          config={config}
          onClose={() => setTicketVenta(null)}
        />
      )}
    </div>
  );
}
