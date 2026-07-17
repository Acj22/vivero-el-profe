import { useState, useEffect, useRef } from 'react';
import { db } from '../../firebase/config'; // Quitamos 'storage' ya que no lo usaremos
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { useConfig } from '../../contexts/ConfigContext';
import { Save, Image } from 'lucide-react'; // Quitamos 'Upload' porque ya no se suben archivos
import logoFijo from '../../profe.jpg'; // <-- Referencia fija a tu imagen local

export default function Configuracion() {
  const { config, saveConfig } = useConfig();
  const { toast } = useToast();
  const { can } = useAuth();
  const [form, setForm] = useState(config);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setForm(config);
  }, [config]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => ({ ...prev, [name]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!can('admin')) {
      toast('No tienes permisos de administrador para cambiar la configuración', 'error');
      return;
    }
    setLoading(true);
    try {
      // Al ser fijo, puedes omitir la lógica de Firebase Storage
      await saveConfig({
        ...form,
        logoUrl: 'profe.jpg', // Opcional: guardas una referencia simple en texto si la necesitas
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
    <div style={{ maxWidth: 700, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Configuración</h1>
          <p className="page-subtitle">Información de la empresa y preferencias del sistema</p>
        </div>
      </div>

      <form onSubmit={handleSave} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div className="card-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* SECCIÓN DEL LOGO OPTIMIZADA */}
          <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 10 }}>
            <div>
              <img
                src={logoFijo} // <-- Usa directamente la importación fija
                alt="Logo Vivero El Profe"
                style={{ width: 80, height: 80, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--color-border)' }}
              />
            </div>
            <div>
              <div style={{ fontWeight: 'bold', color: 'var(--color-text)' }}>Logotipo del Vivero</div>
              <div className="form-hint" style={{ marginTop: 4 }}>
                Imagen corporativa fija establecida en el sistema (`profe.jpg`).
              </div>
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
            <div className="form-hint">
              Se avisará en el Dashboard cuando el stock sea menor o igual a este valor si no hay uno específico configurado en el artículo.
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