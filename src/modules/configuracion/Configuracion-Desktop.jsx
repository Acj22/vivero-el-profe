import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase/config';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { useConfig } from '../../contexts/ConfigContext';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { uploadToCloudinary } from '../../utils/cloudinary';
import { Settings, Save, ImagePlus, X, Leaf } from 'lucide-react';

const MONEDAS = [
  { value: 'MXN', label: 'Peso Mexicano (MXN)' },
  { value: 'USD', label: 'Dólar (USD)' },
  { value: 'EUR', label: 'Euro (EUR)' },
];

export default function Configuracion() {
  const { config } = useConfig();
  const { can } = useAuth();
  const { toast } = useToast();
  const fileRef = useRef();

  const [form, setForm] = useState({
    nombre: '', rfc: '', direccion: '', telefono: '', email: '',
    ciudad: '', estado: '', cp: '', pais: 'México',
    moneda: 'MXN', pieTicket: '',
    logoUrl: '',
  });

  const [logoFile, setLogoFile]     = useState(null);
  const [logoPreview, setLogoPreview] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [loading, setLoading]       = useState(false);

  useEffect(() => {
    if (config) {
      setForm(prev => ({
        ...prev,
        nombre:    config.nombre    || '',
        rfc:       config.rfc       || '',
        direccion: config.direccion || '',
        telefono:  config.telefono  || '',
        email:     config.email     || '',
        ciudad:    config.ciudad    || '',
        estado:    config.estado    || '',
        cp:        config.cp        || '',
        pais:      config.pais      || 'México',
        moneda:    config.moneda    || 'MXN',
        pieTicket: config.pieTicket || '',
        logoUrl:   config.logoUrl   || '',
      }));
      setLogoPreview(config.logoUrl || '');
    }
  }, [config]);

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  const handleLogoFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const removeLogo = () => {
    setLogoFile(null);
    setLogoPreview('');
    set('logoUrl', '');
  };

  const handleSave = async () => {
    if (!can('admin')) { toast('Solo administradores pueden modificar la configuración', 'error'); return; }
    setLoading(true);
    setUploadProgress(0);
    try {
      let logoUrl = form.logoUrl;

      if (logoFile) {
        toast('Subiendo logo a Cloudinary...', 'info');
        logoUrl = await uploadToCloudinary(logoFile, setUploadProgress);
      }

      const data = { ...form, logoUrl, actualizadoEn: serverTimestamp() };
      await setDoc(doc(db, 'configuracion', 'general'), data, { merge: true });
      toast('Configuración guardada exitosamente', 'success');
      setLogoFile(null);
    } catch (err) {
      console.error(err);
      toast('Error al guardar configuración: ' + err.message, 'error');
    } finally {
      setLoading(false);
      setUploadProgress(0);
    }
  };

  return (
    <div style={{ maxWidth: 800, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Configuración</h1>
          <p className="page-subtitle">Datos generales del negocio y preferencias</p>
        </div>
        {can('admin') && (
          <button className="btn btn-primary" onClick={handleSave} disabled={loading}>
            {loading ? (
              <><div className="spinner" style={{ width: 16, height: 16 }} />
                {uploadProgress > 0 ? ` ${uploadProgress}%` : ' Guardando...'}</>
            ) : (
              <><Save size={16} /> Guardar Cambios</>
            )}
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gap: 20 }}>
        {/* Logo del vivero */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Logo del Vivero</span>
          </div>
          <div className="card-body">
            <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
              {/* Vista previa del logo */}
              <div style={{ flexShrink: 0 }}>
                {logoPreview ? (
                  <div style={{ position: 'relative' }}>
                    <img src={logoPreview} alt="Logo"
                      style={{ width: 120, height: 120, borderRadius: 12, objectFit: 'cover',
                        border: '2px solid var(--color-border)', boxShadow: 'var(--shadow-sm)' }} />
                    {can('admin') && (
                      <button onClick={removeLogo}
                        style={{
                          position: 'absolute', top: -8, right: -8,
                          background: 'var(--color-danger)', color: '#fff',
                          border: 'none', borderRadius: '50%', width: 24, height: 24,
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer',
                        }}>
                        <X size={12} />
                      </button>
                    )}
                  </div>
                ) : (
                  <div style={{
                    width: 120, height: 120, borderRadius: 12,
                    background: 'linear-gradient(135deg, var(--color-primary), var(--color-primary-dark))',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    gap: 8, cursor: can('admin') ? 'pointer' : 'default',
                  }} onClick={() => can('admin') && fileRef.current?.click()}>
                    <Leaf size={36} color="#fff" />
                    {can('admin') && (
                      <div style={{ fontSize: '0.65rem', color: 'rgba(255,255,255,0.8)', textAlign: 'center' }}>
                        Clic para subir logo
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div style={{ flex: 1 }}>
                {can('admin') && (
                  <>
                    <button className="btn btn-outline" onClick={() => fileRef.current?.click()}>
                      <ImagePlus size={16} />
                      {logoPreview ? 'Cambiar logo' : 'Subir logo'}
                    </button>
                    <input ref={fileRef} type="file" accept="image/*"
                      style={{ display: 'none' }} onChange={handleLogoFile} />
                    {uploadProgress > 0 && uploadProgress < 100 && (
                      <div style={{ marginTop: 12 }}>
                        <div className="upload-progress-bar">
                          <div className="upload-progress-bar-fill" style={{ width: `${uploadProgress}%` }} />
                        </div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)', marginTop: 4 }}>
                          Subiendo... {uploadProgress}%
                        </div>
                      </div>
                    )}
                  </>
                )}
                <p className="form-hint" style={{ marginTop: 12 }}>
                  El logo se guarda en <strong>Cloudinary</strong> y se usará en el inicio, sidebar y tickets de venta.
                  Formatos: JPG, PNG, WebP. Tamaño recomendado: 200×200 px.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Datos generales */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Datos del Negocio</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label required">Nombre del vivero</label>
                <input className="form-control" value={form.nombre}
                  onChange={e => set('nombre', e.target.value)}
                  placeholder='Ej: Vivero "El Profe"'
                  readOnly={!can('admin')} />
              </div>
              <div className="form-group">
                <label className="form-label">RFC</label>
                <input className="form-control" value={form.rfc}
                  onChange={e => set('rfc', e.target.value.toUpperCase())}
                  placeholder="XAXX010101000"
                  readOnly={!can('admin')} />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Dirección</label>
              <input className="form-control" value={form.direccion}
                onChange={e => set('direccion', e.target.value)}
                placeholder="Calle, número, colonia..."
                readOnly={!can('admin')} />
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Ciudad</label>
                <input className="form-control" value={form.ciudad}
                  onChange={e => set('ciudad', e.target.value)}
                  placeholder="Ciudad"
                  readOnly={!can('admin')} />
              </div>
              <div className="form-group">
                <label className="form-label">Estado</label>
                <input className="form-control" value={form.estado}
                  onChange={e => set('estado', e.target.value)}
                  placeholder="Estado"
                  readOnly={!can('admin')} />
              </div>
              <div className="form-group">
                <label className="form-label">C.P.</label>
                <input className="form-control" value={form.cp}
                  onChange={e => set('cp', e.target.value)}
                  placeholder="00000"
                  readOnly={!can('admin')} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Teléfono</label>
                <input className="form-control" value={form.telefono}
                  onChange={e => set('telefono', e.target.value)}
                  placeholder="+52 000 000 0000"
                  readOnly={!can('admin')} />
              </div>
              <div className="form-group">
                <label className="form-label">Email de contacto</label>
                <input className="form-control" type="email" value={form.email}
                  onChange={e => set('email', e.target.value)}
                  placeholder="contacto@vivero.com"
                  readOnly={!can('admin')} />
              </div>
            </div>
          </div>
        </div>

        {/* Preferencias */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">Preferencias del Sistema</span>
          </div>
          <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="form-group">
              <label className="form-label">Moneda</label>
              <select className="form-control" value={form.moneda}
                onChange={e => set('moneda', e.target.value)}
                disabled={!can('admin')}>
                {MONEDAS.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Texto al pie del ticket</label>
              <textarea className="form-control" rows={2} value={form.pieTicket}
                onChange={e => set('pieTicket', e.target.value)}
                placeholder="Ej: ¡Gracias por su compra! Vuelva pronto."
                readOnly={!can('admin')} />
              <span className="form-hint">Este texto aparece al final de cada ticket de venta.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}