import { createContext, useContext, useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';

const ConfigContext = createContext(null);
export const useConfig = () => useContext(ConfigContext);

const DEFAULT_CONFIG = {
  nombre: 'Vivero "El Profe"',
  direccion: '',
  telefono: '',
  rfc: '',
  moneda: 'MXN',
  simbolo: '$',
  stockMinimo: 5,
  logoUrl: '',
};

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'configuracion', 'general'), (snap) => {
      if (snap.exists()) setConfig({ ...DEFAULT_CONFIG, ...snap.data() });
    });
    return unsub;
  }, []);

  const saveConfig = async (data) => {
    await setDoc(doc(db, 'configuracion', 'general'), data, { merge: true });
  };

  const fmt = (amount) => {
    const n = parseFloat(amount) || 0;
    return `${config.simbolo}${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  return (
    <ConfigContext.Provider value={{ config, saveConfig, fmt }}>
      {children}
    </ConfigContext.Provider>
  );
}
