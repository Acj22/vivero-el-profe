import { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { Save, Image, Upload, Cloud } from 'lucide-react';
import { uploadToCloudinary } from '../../utils/cloudinary';
import logoFijo from '../../profe.jpg';

export default function Configuracion() {
  const { config, saveConfig } = useConfig();
  const { toast } = useToast();
  const { can } = useAuth();
  const [form, setForm] = useState({
    cloudinaryApiSecret: 'RSo1_qw92MhgmEC0r3X2607haRc',
    ...config,
  });
  const [loading, setLoading] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState(config.logoUrl || '');
  const fileRef = useRef();

  useEffect(() => {
    setForm(prev => ({
      cloudinaryApiSecret: 'RSo1_qw92MhgmEC0r3X2607haRc',
      ...config,
    }));
    setLogoPreview(config.logoUrl || '');
  }, [config]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleLogoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!can('admin')) {
      toast('No tienes permisos de administrador para cambiar la configuración', 'error');
      return;
    }
    setLoading(true);
    try {
      let logoUrl = form.logoUrl || '';

      if (logoFile) {
        toast('Subiendo logo a Cloudinary...', 'info');
        logoUrl = await uploadToCloudinary(logoFile, form);
      }

      await saveConfig({
        ...form,
        logoUrl,
        stockMinimo: parseInt(form.stockMinimo) || 5,
      });

      toast('Configuración guardada correctamente', 'success');
    } catch (err) {
      console.error(err);
      toast('Error al guardar la configuración: ' + err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 740, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Configuración</h1>
          <p className="page-subtitle">Información de la empresa y integración con Cloudinary</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* SECCIÓN DEL LOGO CON CLOUDINARY */}
          <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 10 }}>
            <div>
              <img
                src={logoPreview || logoFijo}
                alt="Logo Vivero El Profe"
                style={{ width: 80, height: 80, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <div style={{ fontWeight: 'bold', color: 'var(--color-text)' }}>Logotipo del Vivero</div>
              <div className="form-hint" style={{ marginTop: 4, marginBottom: 8 }}>
                Sube tu logo a Cloudinary para personalizar el sistema y tickets.
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => fileRef.current?.click()}
                disabled={!can('admin')}
              >
                <Upload size={14} /> Subir Nuevo Logo
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={handleLogoChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label required">Nombre de la Empresa</label>
            <input
              className="form-control"
              name="nombre"
              value={form.nombre || ''}
              onChange={handleChange}
              placeholder="Vivero 'El Profe'"
              required
              disabled={!can('admin')}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Dirección Física</label>
            <input
              className="form-control"
              name="direccion"
              value={form.direccion || ''}
              onChange={handleChange}
              placeholder="Calle, número, colonia, código postal..."
              disabled={!can('admin')}
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label">Teléfono de Contacto</label>
              <input
                className="form-control"
                name="telefono"
                value={form.telefono || ''}
                onChange={handleChange}
                placeholder="Teléfono del vivero"
                disabled={!can('admin')}
              />
            </div>
            <div className="form-group">
              <label className="form-label">RFC</label>
              <input
                className="form-control"
                name="rfc"
                value={form.rfc || ''}
                onChange={handleChange}
                placeholder="RFC de la empresa"
                disabled={!can('admin')}
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label className="form-label required">Moneda por defecto</label>
              <select
                className="form-control"
                name="moneda"
                value={form.moneda || 'MXN'}
                onChange={handleChange}
                disabled={!can('admin')}
              >
                <option value="MXN">Peso Mexicano (MXN)</option>
                <option value="USD">Dólar Estadounidense (USD)</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label required">Símbolo de Moneda</label>
              <input
                className="form-control"
                name="simbolo"
                value={form.simbolo || '$'}
                onChange={handleChange}
                placeholder="$"
                required
                disabled={!can('admin')}
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label required">Alerta de Stock Mínimo General</label>
            <input
              className="form-control"
              type="number"
              name="stockMinimo"
              value={form.stockMinimo || 5}
              onChange={handleChange}
              min="1"
              required
              disabled={!can('admin')}
            />
          </div>

          {/* SECCIÓN CLOUDINARY */}
          <div style={{
            marginTop: 10,
            padding: 16,
            borderRadius: 'var(--radius-lg)',
            border: '1px solid var(--color-border)',
            background: 'var(--color-surface-2)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-primary)', fontWeight: 700 }}>
              <Cloud size={20} />
              <span>Configuración de Almacenamiento Cloudinary</span>
            </div>

            <div className="form-row-3">
              <div className="form-group">
                <label className="form-label">Cloud Name</label>
                <input
                  className="form-control"
                  name="cloudinaryCloudName"
                  value={form.cloudinaryCloudName || ''}
                  onChange={handleChange}
                  placeholder="ej: tu-cloud-name"
                  disabled={!can('admin')}
                />
              </div>
              <div className="form-group">
                <label className="form-label">API Key</label>
                <input
                  className="form-control"
                  name="cloudinaryApiKey"
                  value={form.cloudinaryApiKey || ''}
                  onChange={handleChange}
                  placeholder="ej: 123456789012345"
                  disabled={!can('admin')}
                />
              </div>
              <div className="form-group">
                <label className="form-label">API Secret</label>
                <input
                  className="form-control"
                  type="password"
                  name="cloudinaryApiSecret"
                  value={form.cloudinaryApiSecret || 'RSo1_qw92MhgmEC0r3X2607haRc'}
                  onChange={handleChange}
                  disabled={!can('admin')}
                />
              </div>
            </div>
            <div className="form-hint">
              Estas credenciales se utilizarán para guardar todas las imágenes del vivero en la nube de Cloudinary.
            </div>
          </div>
        </div>

        {can('admin') && (
          <div className="card-footer" style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" type="submit" disabled={loading}>
              {loading ? (
                <div className="spinner" style={{ width: 16, height: 16 }} />
              ) : (
                <><Save size={16} /> Guardar Configuración</>
              )}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}