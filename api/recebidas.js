import { list, get } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

function codigoValido(recebido) {
  const esperado = process.env.UPLOAD_CODE || '';
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function lerJson(pathname) {
  const resultado = await get(pathname, { access: 'private' });
  if (!resultado || resultado.statusCode !== 200 || !resultado.stream) return null;
  const texto = await new Response(resultado.stream).text();
  try { return JSON.parse(texto); } catch { return null; }
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ erro: 'Método não permitido.' });
  if (!codigoValido(String(req.headers['x-codigo'] || ''))) {
    return res.status(401).json({ erro: 'Código de acesso incorreto.' });
  }

  try {
    const fotoId = String(req.query?.foto || '');
    if (fotoId) {
      // Baixa o arquivo original de um envio, foto ou video, pelo id.
      const listas = await Promise.all([
        list({ prefix: `fotos-recebidas/${fotoId}.` }),
        list({ prefix: `videos-recebidos/${fotoId}.` }),
      ]);
      const blobs = listas.flatMap((l) => l.blobs);
      const foto = blobs.find((b) => !b.pathname.endsWith('.json'));
      if (!foto) return res.status(404).json({ erro: 'Arquivo não encontrado.' });
      const resultado = await get(foto.pathname, { access: 'private' });
      if (!resultado || resultado.statusCode !== 200 || !resultado.stream) {
        return res.status(404).json({ erro: 'Arquivo não encontrado.' });
      }
      res.setHeader('Content-Type', resultado.blob?.contentType || 'application/octet-stream');
      const buffer = Buffer.from(await new Response(resultado.stream).arrayBuffer());
      return res.status(200).send(buffer);
    }

    const listas = await Promise.all([
      list({ prefix: 'fotos-recebidas/' }),
      list({ prefix: 'videos-recebidos/' }),
    ]);
    const blobs = listas.flatMap((l) => l.blobs);
    const metas = blobs.filter((b) => b.pathname.endsWith('.json'));
    const envios = [];
    for (const meta of metas) {
      const dados = await lerJson(meta.pathname);
      const id = meta.pathname.replace(/^(fotos|videos)-recebidos\//, '').replace(/\.json$/, '');
      envios.push({ id, ...(dados || {}), enviadoEm: dados?.enviadoEm || meta.uploadedAt });
    }
    envios.sort((a, b) => String(b.enviadoEm).localeCompare(String(a.enviadoEm)));
    return res.status(200).json({ envios });
  } catch (err) {
    console.error('recebidas falhou', err);
    return res.status(500).json({ erro: 'Falha ao listar as fotos recebidas.' });
  }
}
