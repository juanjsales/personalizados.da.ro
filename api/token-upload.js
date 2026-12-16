import { handleUpload } from '@vercel/blob/client';
import { timingSafeEqual } from 'node:crypto';

// Autoriza o envio direto do celular para o armazenamento privado.
// O arquivo nao passa por esta funcao: funcoes da Vercel cortam o
// corpo da requisicao em 4,5 MB, o que quebraria foto original
// de celular e qualquer video de Reel.

const TIPOS_FOTO = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
const TIPOS_VIDEO = ['video/mp4', 'video/quicktime', 'video/webm'];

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
    const texto = await lerCorpo(req);
    const body = JSON.parse(texto || '{}');
    const host = req.headers['x-forwarded-host'] || req.headers.host || '';
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const request = new Request(`${proto}://${host}/api/token-upload`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: texto,
    });

    const resposta = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        let codigo = '';
        try { codigo = JSON.parse(clientPayload || '{}').codigo || ''; } catch { codigo = ''; }
        if (!codigoValido(codigo)) throw new Error('Código de acesso incorreto.');

        const ehVideo = pathname.startsWith('videos-recebidos/');
        const ehFoto = pathname.startsWith('fotos-recebidas/');
        if (!ehVideo && !ehFoto) throw new Error('Destino de envio inválido.');

        return {
          allowedContentTypes: ehVideo ? TIPOS_VIDEO : TIPOS_FOTO,
          maximumSizeInBytes: (ehVideo ? 300 : 25) * 1024 * 1024,
          addRandomSuffix: false,
        };
      },
      onUploadCompleted: async () => {
        // O registro das informacoes e feito em /api/registrar,
        // chamado pela pagina logo apos o envio terminar.
      },
    });

    return res.status(200).json(resposta);
  } catch (err) {
    console.error('token-upload falhou', err);
    return res.status(400).json({ erro: err.message || 'Não consegui autorizar o envio.' });
  }
}
