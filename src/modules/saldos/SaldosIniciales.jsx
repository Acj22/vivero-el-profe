import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase/config';
import {
  collection, getDocs, addDoc, doc, serverTimestamp,
  query, orderBy, where, Timestamp, writeBatch, increment, updateDoc, getDoc
} from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { Plus, X, Database, Upload, FileText, Check, Download } from 'lucide-react';
import Papa from 'papaparse';
import { format } from 'date-fns';

/* ─── Modal manual ────────────────────────────────────────── */
function SaldoManualModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [articulos, setArticulos] = useState([]);
  const [lineas, setLineas] = useState([
    { articuloId: '', codigo: '', descripcion: '', cantidad: '', costoPromedio: '', stock: 0 }
  ]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getDocs(query(collection(db, 'articulos'), orderBy('codigo')))
      .then(snap => setArticulos(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, []);

  const addLinea = () =>
    setLineas(l => [...l, { articuloId: '', codigo: '', descripcion: '', cantidad: '', costoPromedio: '', stock: 0 }]);

  const removeLinea = (i) => setLineas(l => l.filter((_, idx) => idx !== i));

  const selectArticulo = (i, id) => {
    const art = articulos.find(a => a.id === id);
    setLineas(l => {
      const copy = [...l];
      copy[i] = {
        ...copy[i],
        articuloId:   art?.id || '',
        codigo:       art?.codigo || '',
        descripcion:  art?.nombre || art?.descripcion || '',
        costoPromedio: art?.precioCompra || '',
        stock:        art?.stock || 0,
      };
      return copy;
    });
  };

  const updateLinea = (i, field, val) => {
    setLineas(l => {
      const copy = [...l];
      copy[i] = { ...copy[i], [field]: val };
      return copy;
    });
  };

  const handleGuardar = async () => {
    const validas = lineas.filter(l => l.articuloId && l.cantidad);
    if (validas.length === 0) { toast('Agrega al menos una línea válida', 'warning'); return; }

    setLoading(true);
    try {
      const batch = writeBatch(db);

      for (const linea of validas) {
        const cantidad = parseFloat(linea.cantidad);
        const costo    = parseFloat(linea.costoPromedio) || 0;

        // Actualizar stock
        const artRef = doc(db, 'articulos', linea.articuloId);
        batch.update(artRef, {
          stock: increment(cantidad),
          precioCompra: costo,
        });

        // Saldo inicial
        const saldoRef = doc(collection(db, 'saldos_iniciales'));
        batch.set(saldoRef, {
          articuloId:   linea.articuloId,
          codigo:       linea.codigo,
          descripcion:  linea.descripcion,
          cantidad,
          costoPromedio: costo,
          usuario:      user?.codigo || user?.email || 'Sistema',
          fecha:        Timestamp.now(),
          fechaCreacion: serverTimestamp(),
        });

        // Movimiento
        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo:        'Saldo Inicial',
          articuloId:  linea.articuloId,
          codigo:      linea.codigo,
          descripcion: linea.descripcion,
          cantidad,
          fecha:       Timestamp.now(),
          usuario:     user?.codigo || user?.email || 'Sistema',
          observaciones: 'Carga de saldo inicial',
        });
      }

      await batch.commit();
      toast('Saldos iniciales cargados correctamente', 'success');
      onSaved();
    } catch (err) {
      toast('Error: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-xl">
        <div className="modal-header">
          <h3 className="card-title">Captura Manual de Saldos Iniciales</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          <div className="alert alert-info" style={{ marginBottom: 16 }}>
            Estos saldos se sumarán al stock actual de cada artículo.
            Se generarán movimientos de tipo "Saldo Inicial".
          </div>
          <div className="table-wrapper" style={{ marginBottom: 12 }}>
            <table className="detail-table">
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Descripción</th>
                  <th style={{ width: 80 }}>Stock Act.</th>
                  <th style={{ width: 110 }}>Cantidad</th>
                  <th style={{ width: 130 }}>Costo Promedio</th>
                  <th style={{ width: 40 }}></th>
                </tr>
              </thead>
              <tbody>
                {lineas.map((l, i) => (
                  <tr key={i}>
                    <td>
                      <select className="form-control"
                        value={l.articuloId}
                        onChange={e => selectArticulo(i, e.target.value)}>
                        <option value="">Seleccionar...</option>
                        {articulos.map(a => (
                          <option key={a.id} value={a.id}>{a.codigo} — {a.nombre || a.descripcion}</option>
                        ))}
                      </select>
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--color-text-secondary)' }}>
                      {l.descripcion || '—'}
                    </td>
                    <td style={{ textAlign: 'center', fontWeight: 700 }}>{l.stock}</td>
                    <td>
                      <input className="form-control" type="number" min="0" step="0.01"
                        value={l.cantidad}
                        onChange={e => updateLinea(i, 'cantidad', e.target.value)}
                        placeholder="0" />
                    </td>
                    <td>
                      <input className="form-control" type="number" min="0" step="0.01"
                        value={l.costoPromedio}
                        onChange={e => updateLinea(i, 'costoPromedio', e.target.value)}
                        placeholder="0.00" />
                    </td>
                    <td>
                      {lineas.length > 1 && (
                        <button className="btn-icon btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => removeLinea(i)}>
                          <X size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="btn btn-outline btn-sm" onClick={addLinea}>
            <Plus size={14} /> Agregar línea
          </button>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleGuardar} disabled={loading}>
            {loading
              ? <div className="spinner" style={{ width: 16, height: 16 }} />
              : <><Check size={16} /> Cargar Saldos</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Modal importar CSV/Excel ────────────────────────────── */
function ImportarSaldoModal({ onClose, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [rows, setRows]       = useState([]);
  const [preview, setPreview] = useState([]);
  const [loading, setLoading] = useState(false);
  const fileRef = useRef();

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'csv') {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (result) => {
          setRows(result.data);
          setPreview(result.data.slice(0, 5));
        },
      });
    } else if (ext === 'xlsx' || ext === 'xls') {
      import('xlsx').then(XLSX => {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const wb = XLSX.read(ev.target.result, { type: 'array' });
          const ws = wb.Sheets[wb.SheetNames[0]];
          const data = XLSX.utils.sheet_to_json(ws);
          setRows(data);
          setPreview(data.slice(0, 5));
        };
        reader.readAsArrayBuffer(file);
      });
    } else {
      toast('Solo se aceptan archivos CSV o Excel (.xlsx)', 'error');
    }
  };

  const handleImportar = async () => {
    if (rows.length === 0) { toast('No hay datos para importar', 'warning'); return; }
    setLoading(true);
    try {
      // Obtener todos los artículos para cruzar por código
      const artsSnap = await getDocs(collection(db, 'articulos'));
      const artsByCode = {};
      artsSnap.docs.forEach(d => {
        const data = d.data();
        artsByCode[data.codigo?.toUpperCase()] = { id: d.id, ...data };
      });

      let importados = 0;
      let errores = 0;
      const batch = writeBatch(db);

      for (const row of rows) {
        const codigo   = (row['codigo'] || row['Codigo'] || row['CODIGO'] || '').toString().trim().toUpperCase();
        const cantidad = parseFloat(row['cantidad'] || row['Cantidad'] || row['CANTIDAD'] || 0);
        const costo    = parseFloat(row['costo_promedio'] || row['Costo'] || row['COSTO'] || 0);

        if (!codigo || !cantidad) { errores++; continue; }

        const art = artsByCode[codigo];
        if (!art) { errores++; continue; }

        const artRef = doc(db, 'articulos', art.id);
        batch.update(artRef, { stock: increment(cantidad), precioCompra: costo || art.precioCompra });

        const saldoRef = doc(collection(db, 'saldos_iniciales'));
        batch.set(saldoRef, {
          articuloId:   art.id,
          codigo,
          descripcion:  art.nombre || art.descripcion,
          cantidad,
          costoPromedio: costo,
          usuario:      user?.codigo || user?.email || 'Sistema',
          fecha:        Timestamp.now(),
          fechaCreacion: serverTimestamp(),
        });

        const movRef = doc(collection(db, 'movimientos'));
        batch.set(movRef, {
          tipo:        'Saldo Inicial',
          articuloId:  art.id,
          codigo,
          descripcion: art.nombre || art.descripcion,
          cantidad,
          fecha:       Timestamp.now(),
          usuario:     user?.codigo || user?.email || 'Sistema',
          observaciones: 'Importación de saldo inicial',
        });

        importados++;
      }

      await batch.commit();
      toast(`Importados: ${importados} registros. Errores: ${errores}`, importados > 0 ? 'success' : 'warning');
      if (importados > 0) onSaved();
    } catch (err) {
      toast('Error en la importación: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const downloadTemplate = () => {
    const csv = 'codigo,cantidad,costo_promedio\nPLT-001,10,25.00\nPLT-002,5,80.50\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = 'plantilla_saldos_iniciales.csv';
    a.click();
  };

  return (
    <div className="modal-overlay">
      <div className="modal modal-lg">
        <div className="modal-header">
          <h3 className="card-title">Importar Saldos Iniciales</h3>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="alert alert-info">
            El archivo debe tener las columnas: <strong>codigo, cantidad, costo_promedio</strong>.<br />
            El código debe coincidir exactamente con el código del artículo en el sistema.
          </div>

          <button className="btn btn-outline btn-sm" style={{ width: 'fit-content' }}
            onClick={downloadTemplate}>
            <Download size={14} /> Descargar plantilla CSV de ejemplo
          </button>

          <div className="form-group">
            <label className="form-label">Seleccionar archivo (CSV o Excel)</label>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="form-control"
              onChange={handleFile}
            />
          </div>

          {preview.length > 0 && (
            <div>
              <div className="form-label" style={{ marginBottom: 8 }}>
                Vista previa (primeras 5 filas de {rows.length} registros):
              </div>
              <div className="table-wrapper">
                <table className="detail-table">
                  <thead>
                    <tr>
                      {Object.keys(preview[0]).map(k => <th key={k}>{k}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.map((row, i) => (
                      <tr key={i}>
                        {Object.values(row).map((v, j) => <td key={j}>{v}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary"
            onClick={handleImportar}
            disabled={loading || rows.length === 0}>
            {loading
              ? <div className="spinner" style={{ width: 16, height: 16 }} />
              : <><Upload size={16} /> Importar {rows.length} registros</>
            }
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Módulo principal ────────────────────────────────────── */
export default function SaldosIniciales() {
  const [saldos, setSaldos]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal]     = useState(null); // 'manual' | 'importar'
  const { fmt } = useConfig();
  const { can } = useAuth();

  const load = async () => {
    setLoading(true);
    const snap = await getDocs(query(collection(db, 'saldos_iniciales'), orderBy('fecha', 'desc')));
    setSaldos(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Saldos Iniciales</h1>
          <p className="page-subtitle">Carga de inventario inicial para artículos existentes</p>
        </div>
        {can('create') && (
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn btn-outline" onClick={() => setModal('importar')}>
              <Upload size={16} /> Importar CSV/Excel
            </button>
            <button className="btn btn-primary" onClick={() => setModal('manual')}>
              <Plus size={18} /> Captura Manual
            </button>
          </div>
        )}
      </div>

      <div className="card">
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}>
            <div className="spinner" style={{ width: 32, height: 32 }} />
          </div>
        ) : saldos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><Database size={28} /></div>
            <h3>No hay saldos iniciales registrados</h3>
            <p>Carga los inventarios existentes del vivero para comenzar a operar.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Código</th>
                  <th>Descripción</th>
                  <th>Cantidad</th>
                  <th>Costo Promedio</th>
                  <th>Valor</th>
                  <th>Usuario</th>
                </tr>
              </thead>
              <tbody>
                {saldos.map(s => {
                  const fecha = s.fecha?.toDate ? s.fecha.toDate() : new Date();
                  return (
                    <tr key={s.id}>
                      <td style={{ fontSize: '0.8rem' }}>{format(fecha, 'dd/MM/yyyy HH:mm')}</td>
                      <td style={{ fontWeight: 700, fontFamily: 'monospace', color: 'var(--color-primary)' }}>
                        {s.codigo}
                      </td>
                      <td style={{ fontSize: '0.875rem' }}>{s.descripcion}</td>
                      <td style={{ fontWeight: 700 }}>{s.cantidad}</td>
                      <td>{fmt(s.costoPromedio || 0)}</td>
                      <td style={{ fontWeight: 700 }}>{fmt((s.cantidad || 0) * (s.costoPromedio || 0))}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{s.usuario}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal === 'manual' && (
        <SaldoManualModal onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />
      )}
      {modal === 'importar' && (
        <ImportarSaldoModal onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />
      )}
    </div>
  );
}
