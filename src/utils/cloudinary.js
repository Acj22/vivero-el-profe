// ============================================================
//  HELPER DE INTEGRACIÓN CON CLOUDINARY — Web Crypto SHA-1
// ============================================================

async function sha1(string) {
  const utf8 = new TextEncoder().encode(string);
  const hashBuffer = await crypto.subtle.digest('SHA-1', utf8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export async function uploadToCloudinary(file, config = {}) {
  const cloudName = config.cloudinaryCloudName?.trim();
  const apiKey    = config.cloudinaryApiKey?.trim();
  const apiSecret = config.cloudinaryApiSecret?.trim() || 'RSo1_qw92MhgmEC0r3X2607haRc';

  if (!file) {
    throw new Error('No se ha seleccionado ningún archivo.');
  }

  if (!cloudName || !apiKey) {
    throw new Error('Por favor configura el Cloud Name y API Key de Cloudinary en el módulo de Configuración.');
  }

  const timestamp = Math.round(Date.now() / 1000);
  // Firma requerida por Cloudinary: parámetros ordenados alfabéticamente concatenados con apiSecret
  const strToSign = `timestamp=${timestamp}${apiSecret}`;
  const signature = await sha1(strToSign);

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', apiKey);
  formData.append('timestamp', timestamp);
  formData.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Error al subir la imagen a Cloudinary.');
  }

  return data.secure_url;
}
