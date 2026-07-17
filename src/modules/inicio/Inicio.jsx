import { useConfig } from '../../contexts/ConfigContext';
import { Leaf, Phone, MapPin, FileText } from 'lucide-react';
import logoFijo from '../../profe.jpg'; // <-- Importamos tu imagen de forma fija aquí también

export default function Inicio() {
  const { config } = useConfig();

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '70vh',
      textAlign: 'center',
      padding: '40px 20px',
    }}>
      <div className="card" style={{
        maxWidth: 600,
        width: '100%',
        padding: '40px 32px',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--shadow-lg)',
        border: '1px solid var(--color-border)',
        background: 'var(--color-surface)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 20
      }}>

        {/* Renderiza siempre tu logotipo fijo local */}
        <img
          src={logoFijo}
          alt="Logo Vivero El Profe"
          style={{
            width: 140,
            height: 140,
            borderRadius: 'var(--radius-lg)',
            objectFit: 'cover',
            border: '2px solid var(--color-primary)',
            boxShadow: 'var(--shadow-md)'
          }}
        />

        <h1 style={{
          fontSize: '2.2rem',
          color: 'var(--color-primary)',
          fontWeight: 800,
          margin: '10px 0 0'
        }}>
          {config.nombre || 'Vivero "El Profe"'}
        </h1>
        <p style={{
          fontSize: '1rem',
          color: 'var(--color-text-secondary)',
          maxWidth: 450,
          margin: 0
        }}>
          ¡Bienvenido al sistema de administración del vivero! Selecciona una opción en el menú lateral para comenzar a operar.
        </p>

        {(config.direccion || config.telefono || config.rfc) && (
          <div style={{
            width: '100%',
            borderTop: '1px solid var(--color-border-light)',
            paddingTop: 20,
            marginTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            alignItems: 'flex-start',
            fontSize: '0.9rem',
            color: 'var(--color-text-secondary)'
          }}>
            {config.direccion && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <MapPin size={18} color="var(--color-primary)" />
                <span>{config.direccion}</span>
              </div>
            )}
            {config.telefono && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Phone size={18} color="var(--color-primary)" />
                <span>{config.telefono}</span>
              </div>
            )}
            {config.rfc && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <FileText size={18} color="var(--color-primary)" />
                <span>RFC: {config.rfc}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}