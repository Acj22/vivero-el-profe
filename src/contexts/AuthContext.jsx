import { createContext, useContext, useState, useEffect } from 'react';
import { db } from '../firebase/config';
import { collection, query, where, getDocs, addDoc, doc, getDoc } from 'firebase/firestore';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [permissionsMap, setPermissionsMap] = useState(null);

  useEffect(() => {
    const saved = localStorage.getItem('vp-user-session');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setUser(parsed);
        setProfile(parsed);
      } catch (e) {
        localStorage.removeItem('vp-user-session');
      }
    }

    const loadPerms = async () => {
      try {
        const snap = await getDoc(doc(db, 'configuracion', 'permisos'));
        if (snap.exists()) {
          setPermissionsMap(snap.data().roles);
        }
      } catch (e) {
        console.error("Error al cargar mapa de permisos:", e);
      } finally {
        setLoading(false);
      }
    };
    loadPerms();
  }, []);

  const login = async (codigo, password) => {
    const cleanCode = codigo.trim().toUpperCase();
    
    // 1. Verificar si la base de datos de usuarios está vacía
    const allUsersSnap = await getDocs(collection(db, 'usuarios'));
    if (allUsersSnap.empty) {
      // Crear administrador inicial por defecto
      const defaultAdmin = {
        codigo: 'ADMIN',
        nombre: 'Administrador Principal',
        password: 'admin',
        rol: 'admin',
        grupo: 'Administración',
        activo: true,
        fechaCreacion: new Date()
      };
      const docRef = await addDoc(collection(db, 'usuarios'), defaultAdmin);
      defaultAdmin.id = docRef.id;
      
      if (cleanCode === 'ADMIN' && password === 'admin') {
        setUser(defaultAdmin);
        setProfile(defaultAdmin);
        localStorage.setItem('vp-user-session', JSON.stringify(defaultAdmin));
        return defaultAdmin;
      }
    }

    // 2. Buscar usuario por código
    const q = query(collection(db, 'usuarios'), where('codigo', '==', cleanCode));
    const snap = await getDocs(q);
    if (snap.empty) {
      throw new Error('Código de usuario no registrado.');
    }

    const docUser = snap.docs[0];
    const dataUser = { id: docUser.id, ...docUser.data() };

    // 3. Validar contraseña
    if (dataUser.password !== password) {
      throw new Error('Contraseña incorrecta.');
    }

    // 4. Validar si está activo
    if (dataUser.activo === false) {
      throw new Error('El usuario está inactivo.');
    }

    setUser(dataUser);
    setProfile(dataUser);
    localStorage.setItem('vp-user-session', JSON.stringify(dataUser));
    return dataUser;
  };

  const logout = () => {
    setUser(null);
    setProfile(null);
    localStorage.removeItem('vp-user-session');
  };

  // roles: admin > cajero > lectura
  const can = (action) => {
    if (!profile) return false;
    const rol = profile.rol || 'lectura';
    if (rol === 'admin') return true; // admin siempre tiene acceso a todo

    // Si tenemos el mapa cargado, verificamos el permiso correspondiente
    if (permissionsMap && permissionsMap[rol]) {
      return !!permissionsMap[rol][action];
    }
    
    // Fallback de seguridad por defecto
    if (rol === 'cajero') return ['read', 'create', 'sell', 'buy'].includes(action);
    return action === 'read';
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}
