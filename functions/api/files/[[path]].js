// Cloudflare Pages Function — sauvegarde de fichiers WarLike par logiciel (R2).
// Liaison R2 : WARLIKE_FILES (bucket "warlike-files"). Secret : WARLIKE_CLOUD_TOKEN.
// Routes :
//   GET    /api/files                    -> liste des dossiers (logiciels)
//   GET    /api/files/<logiciel>         -> liste des fichiers du dossier
//   GET    /api/files/<logiciel>/<fichier> -> téléchargement
//   PUT    /api/files/<logiciel>/<fichier> -> envoi (corps = contenu du fichier)
//   DELETE /api/files/<logiciel>/<fichier> -> suppression
// Accès anonyme interdit. Le secret ne doit jamais être commité.

export const SOFTWARE = ['editor', 'hub', 'v2-phaser', 'v2-three', 'csharp', 'python', 'native', 'exports'];
const MAX_BYTES = 25 * 1024 * 1024;
const MAX_NAME = 180;

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extra },
  });

function same(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// Nom de fichier sûr : pas de sous-chemin, pas de "..", pas de caractères de contrôle.
export function safeName(raw) {
  let name;
  try { name = decodeURIComponent(raw); } catch { return null; }
  if (!name || name.length > MAX_NAME) return null;
  if (/[\\/\u0000-\u001f]/.test(name) || name === '.' || name === '..' || name.startsWith('.')) return null;
  return name;
}

export async function onRequest(context) {
  const { request, env, params } = context;
  if (!env.WARLIKE_FILES || !env.WARLIKE_CLOUD_TOKEN) return json({ error: 'Cloud non configuré' }, 503);

  const token = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!same(token, env.WARLIKE_CLOUD_TOKEN)) return json({ error: 'Unauthorized' }, 401);

  const parts = (Array.isArray(params.path) ? params.path : params.path ? [params.path] : []).filter(Boolean);
  const method = request.method;

  if (parts.length === 0) {
    if (method !== 'GET') return json({ error: 'Method not allowed' }, 405, { Allow: 'GET' });
    return json({ software: SOFTWARE });
  }

  const software = parts[0];
  if (!SOFTWARE.includes(software)) return json({ error: 'Logiciel inconnu', software: SOFTWARE }, 404);

  if (parts.length === 1) {
    if (method !== 'GET') return json({ error: 'Method not allowed' }, 405, { Allow: 'GET' });
    const listed = await env.WARLIKE_FILES.list({ prefix: `${software}/`, limit: 1000 });
    return json({
      software,
      truncated: listed.truncated,
      files: listed.objects.map((o) => ({
        name: o.key.slice(software.length + 1),
        size: o.size,
        uploaded: o.uploaded,
      })),
    });
  }

  if (parts.length !== 2) return json({ error: 'Chemin invalide' }, 400);
  const name = safeName(parts[1]);
  if (!name) return json({ error: 'Nom de fichier invalide' }, 400);
  const key = `${software}/${name}`;

  if (method === 'GET') {
    const obj = await env.WARLIKE_FILES.get(key);
    if (!obj) return json({ error: 'Introuvable' }, 404);
    const headers = new Headers({ 'Cache-Control': 'no-store' });
    obj.writeHttpMetadata(headers);
    headers.set('etag', obj.httpEtag);
    if (!headers.get('Content-Type')) headers.set('Content-Type', 'application/octet-stream');
    return new Response(obj.body, { headers });
  }

  if (method === 'PUT') {
    const declared = Number(request.headers.get('Content-Length') || 0);
    if (declared > MAX_BYTES) return json({ error: 'Fichier trop volumineux (25 Mo max)' }, 413);
    const body = await request.arrayBuffer();
    if (body.byteLength > MAX_BYTES) return json({ error: 'Fichier trop volumineux (25 Mo max)' }, 413);
    await env.WARLIKE_FILES.put(key, body, {
      httpMetadata: { contentType: request.headers.get('Content-Type') || 'application/octet-stream' },
    });
    return json({ ok: true, key, size: body.byteLength });
  }

  if (method === 'DELETE') {
    await env.WARLIKE_FILES.delete(key);
    return json({ ok: true, key });
  }

  return json({ error: 'Method not allowed' }, 405, { Allow: 'GET, PUT, DELETE' });
}
