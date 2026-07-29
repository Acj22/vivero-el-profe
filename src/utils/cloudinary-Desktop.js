// ============================================================
//  CLOUDINARY — Vivero "El Profe"
//  Upload sin necesidad de backend (unsigned preset)
//  IMPORTANTE: En Cloudinary Dashboard → Settings → Upload →
//  Add upload preset → Signing mode: Unsigned → Name: vivero_uploads
// ============================================================

const CLOUD_NAME    = 'dbttkejv';
const UPLOAD_PRESET = 'vivero'; // Preset no firmado (unsigned)


/**
 * Sube un archivo de imagen a Cloudinary.
 * @param {File} file - El archivo de imagen a subir
 * @param {Function} onProgress - Callback (0-100) para mostrar progreso
 * @returns {Promise<string>} URL segura de la imagen
 */
export async function uploadToCloudinary(file, onProgress) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', UPLOAD_PRESET);
  formData.append('folder', 'vivero-el-profe');

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`);

    if (onProgress) {
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          onProgress(Math.round((e.loaded / e.total) * 100));
        }
      });
    }

    xhr.onload = () => {
      if (xhr.status === 200) {
        const data = JSON.parse(xhr.responseText);
        resolve(data.secure_url);
      } else {
        try {
          const err = JSON.parse(xhr.responseText);
          reject(new Error(err?.error?.message || 'Error al subir imagen a Cloudinary'));
        } catch {
          reject(new Error('Error al subir la imagen a Cloudinary'));
        }
      }
    };

    xhr.onerror = () => reject(new Error('Error de red al subir imagen. Revisa tu conexión.'));
    xhr.send(formData);
  });
}
