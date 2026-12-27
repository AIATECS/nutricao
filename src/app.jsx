import { render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { variante, VERSAO } from './config.js';
import { abrir, cfg, setCfg, estado, grava } from './lib/db.js';
import { carregaBase } from './dominio/alimentos.js';
import { atualiza } from './dominio/treino.js';
import { N, usaNav, usaDados, inicia, ir, abre, tiraAviso, avisar, fecha } from './ui/nav.js';
import { I } from './ui/icones.jsx';
import { hoje } from './lib/util.js';
import { Hoje } from './telas/Hoje.jsx';
import { Plano } from './telas/Plano.jsx';
import { Receita, Lanche } from './telas/Receitas.jsx';
import { Evolucao } from './telas/Evolucao.jsx';
import { Assistente } from './telas/Assistente.jsx';
import { Mais, Alimentos, Lembretes, Backup, Privacidade, Calendario, Busca } from './telas/Mais.jsx';
import { Perfil } from './telas/Perfil.jsx';
import { Metas } from './telas/Metas.jsx';
import { Calculadoras } from './telas/Calculadoras.jsx';
import { Integracoes } from './telas/Integracoes.jsx';
import { Inicio } from './telas/Inicio.jsx';
import { FolhaNovo } from './telas/Novo.jsx';
import { leInicio, aplicaInicio, pronto } from './dominio/inicio.js';
import { FolhaSenha, buscaDieta } from './telas/Senha.jsx';
import { recebePonte } from './dominio/saude.js';
import { receitaDoLink } from './dominio/envio.js';
import { vigia } from './dominio/lembretes.js';
import { levar } from './telas/destinos.jsx';
import { FolhaAgua } from './telas/Folhas.jsx';
import { recebidos } from './telas/Receber.jsx';
import { contaPlano, ligaRelogio } from './dominio/conta.js';

const TELAS = { hoje: Hoje, plano: Plano, receita: Receita, lanche: Lanche, evolucao: Evolucao, assistente: Assistente, mais: Mais, alimentos: Alimentos, lembretes: Lembretes, backup: Backup, privacidade: Privacidade, calendario: Calendario, busca: Busca, perfil: Perfil, metas: Metas, calculadoras: Calculadoras, integracoes: Integracoes, inicio: Inicio };
const BASE = [['hoje', 'Hoje', 'hoje'], ['plano', 'Plano', 'plano'], ['evolucao', 'Evolução', 'evol'], ['assistente', 'Assistente', 'assist']]; const DE = { receita: 'plano', lanche: 'plano', calendario: 'hoje' };
function App() {
  const n = usaNav(), [, forca] = useState(0); usaDados(); useEffect(() => { const v = () => { if (document.visibilityState === 'visible') { atualiza(variante().treino.chave); contaPlano(); forca(x => x + 1); buscaDieta(); } }; document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v); }, []);
  if (!pronto()) return <><Inicio />{n.folhas.map(f => <f.Comp key={f.id} {...f.props} />)}<Toa n={n} /></>;
  const T = TELAS[n.tela] || Hoje, at = DE[n.tela] || n.tela; const Item = ([k, t, i]) => <button key={k} class={at === k ? 'on' : ''} aria-current={at === k ? 'page' : undefined} onClick={() => ir(k)}><I n={i} />{t}</button>; const mais = d => abre(FolhaNovo, { d });
  return <><nav class="lado" aria-label="Navegação"><p class="nu" style="font-size:24px;padding:0 16px 14px">{variante().nome}</p>{BASE.map(Item)}<button class="mais" onClick={() => mais(n.tela === 'hoje' && n.args.d || hoje())}><I n="mais" />Registrar</button><button class={n.tela === 'mais' ? 'on' : ''} onClick={() => ir('mais')}><I n="pessoa" />Mais</button></nav><main><T key={n.tela + (n.args.id || '')} {...n.args} /></main><nav class="base" aria-label="Navegação">{BASE.slice(0, 2).map(Item)}<button class="mais" aria-label="Registrar" onClick={() => mais(n.tela === 'hoje' && n.args.d || hoje())}><I n="mais" /></button>{BASE.slice(2).map(Item)}</nav>{n.folhas.map(f => <f.Comp key={f.id} {...f.props} />)}<Toa n={n} /></>;
}
const Toa = ({ n }) => n.toast ? <div class={`toa ${n.folhas.length ? 'alto' : ''}`} role="status"><span style="padding:8px 10px 8px 0">{n.toast.t}</span>{n.toast.acao && <button onClick={() => { const f = n.toast.acao.f; tiraAviso(); f(); }}>{n.toast.acao.t}</button>}</div> : null;
// o que chega depois do "#": retorno da ponte, primeiro acesso ou receita enviada pela outra pessoa
async function doLink() {
  const h = location.hash.slice(1); if (!h) return; const limpa = () => history.replaceState(history.state, '', location.pathname + location.search); const [k, v] = h.includes('=') ? [h.slice(0, h.indexOf('=')), h.slice(h.indexOf('=') + 1)] : [h, '']; limpa();
  try {
    if (k === 'ponte') { const r = await recebePonte(v); if (pronto()) ir('hoje'); avisar(`Relógio sincronizado: ${r.dias} ${r.dias === 1 ? 'dia' : 'dias'}${r.corpo ? `, ${r.corpo} pesagens` : ''}`); }
    else if (k === 'semponte') { if (pronto()) ir('integracoes', { semponte: 1 }); }
    else if (k === 'inicio') { const o = await leInicio(v); if (o.p !== variante().id) { location.replace(new URL(`../${o.p}/#inicio=${v}`, location.href)); return; } aplicaInicio(o); if (pronto()) avisar('Seus dados foram incluídos'); }
    else if (k === 's') { N.senha = v; if (pronto()) { if (cfg('inicio').link) avisar('Seus dados já estão aqui'); else abre(FolhaSenha, { auto: v }); } }
    else if (k === 'receita') { const r = await receitaDoLink(v); const x = grava('receitas', { ...r, origem: 'enviada' }); if (pronto()) ir('receita', { id: x.id }); avisar(`Receita "${r.nome}" adicionada`); }
  } catch (e) { avisar(e.message && e.message.length < 90 ? e.message : 'Não consegui abrir este link.'); }
}
async function comeca() {
  const v = variante(); const raiz = document.getElementById('app'); const [base] = await Promise.all([fetch('../core/alimentos.json').then(r => r.json()), abrir(v.banco)]); carregaBase(base); atualiza(v.treino.chave); contaPlano();
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); const pede = new URLSearchParams(location.search).get('ir'); if (pede) history.replaceState(null, '', location.pathname + location.hash); inicia(TELAS[pede] ? pede : 'hoje'); await doLink(); render(<App />, raiz); if (pede && !TELAS[pede] && pronto()) setTimeout(() => pede === 'receber' ? recebidos() : pede === 'agua' ? abre(FolhaAgua, { d: hoje() }) : levar(pede), 60); ligaRelogio(); buscaDieta(); addEventListener('hashchange', doLink); addEventListener('keydown', e => { if (e.key === 'Escape' && N.folhas.length) fecha(); });
  if ('serviceWorker' in navigator && !/[?&]semsw/.test(location.search)) { try { const reg = await navigator.serviceWorker.register('sw.js'); vigia(reg); } catch { vigia(null); } } else vigia(null); if (!estado.persistente) avisar('Este navegador não deixa guardar dados. Saia do modo privado.'); globalThis.__nutri = { VERSAO, cfg, setCfg };
}
comeca().catch(e => { document.getElementById('app').innerHTML = `<div class="app"><h1>Não consegui abrir</h1><p style="margin-top:12px">Feche e abra de novo com internet. Seus dados continuam guardados.</p><p class="t3 mn" style="margin-top:12px">${String(e && e.message || e).replace(/</g, '&lt;')}</p></div>`; });
