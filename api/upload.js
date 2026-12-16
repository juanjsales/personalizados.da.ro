import { put } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

export const config = { api: { bodyParser: false } };

const MAX_BYTES = 15 * 1024 * 1024;
const TIPOS = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']);

function codigoValido(recebido) {
  const esperado = process.env.UPLOAD_CODE || '';
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

function slug(texto) {
  return (texto || 'foto')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    .slice(0, 60) || 'foto';
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
  if (!process.env.UPLOAD_CODE || !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ erro: 'Envio ainda não configurado no servidor.' });
  }

  try {
    const form = await new Response(req, {
      headers: { 'content-type': req.headers['content-type'] || '' },
    }).formData().catch(() => null);
    if (!form) return res.status(400).json({ erro: 'Não consegui ler o envio.' });

    if (!codigoValido(String(form.get('codigo') || ''))) {
      return res.status(401).json({ erro: 'Código de acesso incorreto.' });
    }

    const foto = form.get('foto');
    if (!foto || typeof foto === 'string') return res.status(400).json({ erro: 'Foto não enviada.' });
    if (!TIPOS.has(foto.type)) return res.status(400).json({ erro: 'Envia uma foto em JPG, PNG, WebP ou HEIC.' });
    if (foto.size > MAX_BYTES) return res.status(400).json({ erro: 'Foto muito grande. Limite de 15 MB.' });

    const meta = {
      tema: String(form.get('tema') || '').slice(0, 200),
      nomeIdade: String(form.get('nomeIdade') || '').slice(0, 200),
      tamanho: String(form.get('tamanho') || '').slice(0, 100),
      confeiteira: String(form.get('confeiteira') || '').slice(0, 200),
      autoriza: String(form.get('autoriza') || '').slice(0, 20),
      nomeOriginal: foto.name || '',
      enviadoEm: new Date().toISOString(),
    };
    if (!meta.tema || !meta.nomeIdade) {
      return res.status(400).json({ erro: 'Preenche tema e nome e idade.' });
    }

    const agora = new Date();
    const data = agora.toISOString().slice(0, 10);
    const id = `${data}_${slug(meta.tema)}-${slug(meta.nomeIdade)}_${agora.getTime().toString(36)}`;
    const ext = (foto.name?.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';

    const arquivo = await put(`fotos-recebidas/${id}.${ext}`, foto, {
      access: 'private',
      contentType: foto.type,
      addRandomSuffix: false,
    });
    await put(`fotos-recebidas/${id}.json`, JSON.stringify({ ...meta, arquivo: arquivo.pathname }, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
    });

    return res.status(200).json({ ok: true, id });
  } catch (err) {
    console.error('upload falhou', err);
    return res.status(500).json({ erro: 'Falha no envio. Tenta de novo em instantes.' });
  }
}
