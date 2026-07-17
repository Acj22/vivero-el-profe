// ============================================================
//  CONFIGURACIÓN DE FIREBASE — Vivero "El Profe"
// ============================================================
//  INSTRUCCIONES:
//  1. Ve a https://console.firebase.google.com
//  2. Crea un proyecto nuevo o selecciona el existente
//  3. En Configuración del proyecto > Tus apps > Agregar app web
//  4. Copia los valores de firebaseConfig y pégalos aquí
// ============================================================

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: "AIzaSyCoaVJITrnjOBeaBtUtiw5FNzMn2z1FxWA",
  authDomain: "vivero-el-profe.firebaseapp.com",
  projectId: "vivero-el-profe",
  storageBucket: "vivero-el-profe.firebasestorage.app",
  messagingSenderId: "142862125625",
  appId: "1:142862125625:web:4721a433c2780925709be8"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;
