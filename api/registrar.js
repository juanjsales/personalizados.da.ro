import { list, put } from '@vercel/blob';
import { timingSafeEqual } from 'node:crypto';

// Registra tema, nome e idade e autorizacao depois que o arquivo
// ja subiu direto para o armazenamento privado. Confere que o
// arquivo existe de verdade antes de gravar o registro.

function codigoValido(recebido) {
  const esperado = process.env.UPLOAD_CODE || '';
  if (!esperado || !recebido) return false;
  const a = Buffer.from(String(recebido));
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function lerCorpo(req) {
  const partes = [];
  for await (const parte of req) partes.push(parte);
  return Buffer.concat(partes).toString('utf8');
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ erro: 'Método não permitido.' });
  if (!process.env.UPLOAD_CODE || !process.env.BLOB_READ_WRITE_TOKEN) {
    return res.status(503).json({ erro: 'Envio ainda não configurado no servidor.' });
  }

  try {
    const dados = JSON.parse((await lerCorpo(req)) || '{}');
    if (!codigoValido(dados.codigo)) {
      return res.status(401).json({ erro: 'Código de acesso incorreto.' });
    }

    const pathname = String(dados.pathname || '');
    const ehVideo = pathname.startsWith('videos-recebidos/');
    const ehFoto = pathname.startsWith('fotos-recebidas/');
    if ((!ehVideo && !ehFoto) || pathname.includes('..') || pathname.endsWith('.json')) {
      return res.status(400).json({ erro: 'Arquivo inválido.' });
    }

    const meta = {
      tema: String(dados.tema || '').slice(0, 200),
      nomeIdade: String(dados.nomeIdade || '').slice(0, 200),
      tamanho: String(dados.tamanho || '').slice(0, 100),
      confeiteira: String(dados.confeiteira || '').slice(0, 200),
      autoriza: String(dados.autoriza || '').slice(0, 20),
      nomeOriginal: String(dados.nomeOriginal || '').slice(0, 300),
      tipo: ehVideo ? 'video' : 'foto',
      enviadoEm: new Date().toISOString(),
    };
    if (!meta.tema || !meta.nomeIdade) {
      return res.status(400).json({ erro: 'Preenche tema e nome e idade.' });
    }

    const { blobs } = await list({ prefix: pathname });
    const arquivo = blobs.find((b) => b.pathname === pathname);
    if (!arquivo) return res.status(404).json({ erro: 'Arquivo não encontrado no armazenamento.' });

    const registro = pathname.replace(/\.[^.]+$/, '.json');
    await put(registro, JSON.stringify({ ...meta, arquivo: pathname }, null, 2), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    const id = pathname.split('/').pop().replace(/\.[^.]+$/, '');
    return res.status(200).json({ ok: true, id });
  } catch (err) {
    console.error('registrar falhou', err);
    return res.status(500).json({ erro: 'Falha ao registrar. Tenta de novo em instantes.' });
  }
}
