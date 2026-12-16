import React, { useState } from 'react';

const CORAL = '#EE6C65';
const TEXTO = '#4A3434';
const ROSA = '#FDEDE7';

const inputStyle = {
  width: '100%', padding: '14px 16px', borderRadius: 14,
  border: '1.5px solid #F2C7C1', fontSize: 16, color: TEXTO,
  background: '#fff', boxSizing: 'border-box', outline: 'none',
};
const labelStyle = { display: 'block', fontWeight: 700, color: TEXTO, margin: '18px 0 8px', fontSize: 15 };

export const EnviarFoto = () => {
  const [codigo, setCodigo] = useState(() => localStorage.getItem('ro-upload-code') || '');
  const [foto, setFoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [tema, setTema] = useState('');
  const [nomeIdade, setNomeIdade] = useState('');
  const [tamanho, setTamanho] = useState('');
  const [confeiteira, setConfeiteira] = useState('');
  const [autoriza, setAutoriza] = useState('sim');
  const [estado, setEstado] = useState('form'); // form | enviando | ok | erro
  const [erro, setErro] = useState('');

  const escolherFoto = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFoto(f);
    setPreview(URL.createObjectURL(f));
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!foto) { setErro('Escolhe a foto primeiro.'); return; }
    setEstado('enviando'); setErro('');
    const dados = new FormData();
    dados.append('codigo', codigo.trim());
    dados.append('foto', foto);
    dados.append('tema', tema.trim());
    dados.append('nomeIdade', nomeIdade.trim());
    dados.append('tamanho', tamanho.trim());
    dados.append('confeiteira', confeiteira.trim());
    dados.append('autoriza', autoriza);
    try {
      const r = await fetch('/api/upload', { method: 'POST', body: dados });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.erro || 'Não deu para enviar. Tenta de novo.');
      localStorage.setItem('ro-upload-code', codigo.trim());
      setEstado('ok');
    } catch (err) {
      setErro(err.message);
      setEstado('erro');
    }
  };

  if (estado === 'ok') {
    return (
      <main style={{ minHeight: '100vh', background: ROSA, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <section style={{ background: '#fff', borderRadius: 28, padding: 36, maxWidth: 440, width: '100%', textAlign: 'center' }}>
          <div style={{ fontSize: 52 }}>🎂</div>
          <h1 style={{ color: TEXTO, fontSize: 28, margin: '12px 0' }}>Foto recebida!</h1>
          <p style={{ color: '#5C5C5C', lineHeight: 1.5 }}>Obrigada. A foto já entrou na fila para virar post do Personalizados da Rô.</p>
          <button onClick={() => { setEstado('form'); setFoto(null); setPreview(''); setTema(''); setNomeIdade(''); setTamanho(''); setConfeiteira(''); }}
            style={{ marginTop: 20, background: CORAL, color: '#fff', border: 0, borderRadius: 999, padding: '14px 28px', fontSize: 16, fontWeight: 700, cursor: 'pointer' }}>
            Enviar outra foto
          </button>
        </section>
      </main>
    );
  }

  return (
    <main style={{ minHeight: '100vh', background: ROSA, padding: '28px 18px 48px' }}>
      <section style={{ background: '#fff', borderRadius: 28, padding: '30px 24px 36px', maxWidth: 520, margin: '0 auto' }}>
        <p style={{ color: CORAL, fontWeight: 800, letterSpacing: 1, fontSize: 13, margin: 0 }}>PERSONALIZADOS DA RÔ</p>
        <h1 style={{ color: TEXTO, fontSize: 32, lineHeight: 1.15, margin: '10px 0 8px' }}>Enviar foto do bolo pronto</h1>
        <p style={{ color: '#5C5C5C', lineHeight: 1.5, margin: 0 }}>
          Sobe a foto original, com o topo inteiro aparecendo. Ela vira post do Instagram.
        </p>

        <form onSubmit={enviar}>
          <label style={labelStyle}>Código de acesso</label>
          <input style={inputStyle} type="password" value={codigo} onChange={(e) => setCodigo(e.target.value)} required placeholder="Código da equipe" autoComplete="current-password" />

          <label style={labelStyle}>Foto do bolo pronto</label>
          <label style={{ display: 'block', border: `2px dashed ${CORAL}`, borderRadius: 18, padding: preview ? 10 : 34, textAlign: 'center', cursor: 'pointer', color: CORAL, fontWeight: 700 }}>
            {preview
              ? <img src={preview} alt="Foto escolhida" style={{ width: '100%', borderRadius: 12, display: 'block' }} />
              : 'Toque para escolher a foto'}
            <input type="file" accept="image/*" onChange={escolherFoto} style={{ display: 'none' }} />
          </label>
          {foto && <p style={{ color: '#5C5C5C', fontSize: 13, margin: '8px 0 0' }}>{foto.name}</p>}

          <label style={labelStyle}>Tema</label>
          <input style={inputStyle} value={tema} onChange={(e) => setTema(e.target.value)} required placeholder="Ex.: borboletas douradas" />

          <label style={labelStyle}>Nome e idade</label>
          <input style={inputStyle} value={nomeIdade} onChange={(e) => setNomeIdade(e.target.value)} required placeholder="Ex.: Maria, 60 anos" />

          <label style={labelStyle}>Tamanho do bolo, se souber</label>
          <input style={inputStyle} value={tamanho} onChange={(e) => setTamanho(e.target.value)} placeholder="Ex.: 20 cm" />

          <label style={labelStyle}>Confeiteira, com @ se tiver</label>
          <input style={inputStyle} value={confeiteira} onChange={(e) => setConfeiteira(e.target.value)} placeholder="@confeiteira" />

          <label style={labelStyle}>A cliente autorizou postar no feed?</label>
          <div style={{ display: 'flex', gap: 10 }}>
            {[['sim', 'Sim'], ['nao', 'Não'], ['perguntar', 'Perguntar antes']].map(([v, rotulo]) => (
              <button key={v} type="button" onClick={() => setAutoriza(v)}
                style={{ flex: 1, padding: '12px 6px', borderRadius: 999, fontWeight: 700, cursor: 'pointer',
                  border: `1.5px solid ${CORAL}`,
                  background: autoriza === v ? CORAL : '#fff',
                  color: autoriza === v ? '#fff' : CORAL }}>
                {rotulo}
              </button>
            ))}
          </div>

          {erro && <p style={{ color: '#B3261E', fontWeight: 600, marginTop: 18 }}>{erro}</p>}

          <button type="submit" disabled={estado === 'enviando'}
            style={{ width: '100%', marginTop: 26, background: CORAL, color: '#fff', border: 0, borderRadius: 999, padding: '16px', fontSize: 17, fontWeight: 800, cursor: 'pointer', opacity: estado === 'enviando' ? 0.6 : 1 }}>
            {estado === 'enviando' ? 'Enviando...' : 'Enviar foto'}
          </button>
        </form>
      </section>
    </main>
  );
};
