// Utilidades de Firestore para contadores de folios
import { db } from '../firebase/config';
import { doc, runTransaction, increment } from 'firebase/firestore';

/**
 * Obtiene el siguiente folio para compras o ventas
 * @param {'compras'|'ventas'} tipo
 * @returns {Promise<string>} Folio con formato C-000001 o V-000001
 */
export async function nextFolio(tipo) {
  const ref = doc(db, 'configuracion', 'folios');
  let numero;
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists() ? snap.data() : {};
    numero = (data[tipo] || 0) + 1;
    tx.set(ref, { [tipo]: numero }, { merge: true });
  });
  const prefix = tipo === 'compras' ? 'C' : 'V';
  return `${prefix}-${String(numero).padStart(6, '0')}`;
}

/**
 * Actualiza el stock de un artículo en Firestore
 * @param {string} articuloId
 * @param {number} delta - Positivo para entrada, negativo para salida
 */
export async function updateStock(articuloId, delta) {
  const ref = doc(db, 'articulos', articuloId);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) throw new Error('Artículo no encontrado');
    const currentStock = snap.data().stock || 0;
    const newStock = currentStock + delta;
    if (newStock < 0) throw new Error('Stock insuficiente');
    tx.update(ref, { stock: newStock });
  });
}
