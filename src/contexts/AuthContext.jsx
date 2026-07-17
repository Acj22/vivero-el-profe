import { createContext, useContext, useState, useEffect } from 'react';
import { auth, db } from '../firebase/config';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser]       = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        setUser(firebaseUser);
        try {
          const snap = await getDoc(doc(db, 'usuarios', firebaseUser.uid));
          setProfile(snap.exists() ? snap.data() : { rol: 'admin' });
        } catch {
          setProfile({ rol: 'admin' });
        }
      } else {
        setUser(null);
        setProfile(null);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  const login = (email, password) =>
    signInWithEmailAndPassword(auth, email, password);

  const logout = () => signOut(auth);

  // roles: admin > cajero > lectura
  const can = (action) => {
    if (!profile) return false;
    const rol = profile.rol || 'lectura';
    if (rol === 'admin') return true;
    if (rol === 'cajero') return ['read', 'create', 'sell', 'buy'].includes(action);
    return action === 'read';
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, login, logout, can }}>
      {children}
    </AuthContext.Provider>
  );
}
