// Entrada por senha: traz o que a pessoa já acompanha (perfil, avaliações, dieta, receitas e treino)
import { useState, useEffect } from 'preact/hooks';
import { Bt, Campo, Folha, I } from '../ui/base.jsx';
import { abre, fechaE, ir, avisar } from '../ui/nav.js';
import { cfg, setCfg } from '../lib/db.js';
import { trazDados, formataSenha, limpaSenha, pronto, novidade, atualizaPacote } from '../dominio/inicio.js';

const entrou = () => { if (!pronto()) return; if (cfg('metas').k) { ir('hoje'); avisar('Seus dados entraram'); } else ir('inicio'); };
export function EntraSenha({ auto, depois = entrou }) {
  const [s, setS] = useState(formataSenha(auto || '')), [erro, setE] = useState(null), [oc, setO] = useState(false); const ok = limpaSenha(s).length >= 12;
  const vai = async t => { setO(true); setE(null); try { await trazDados(t); depois(); } catch (x) { setE(x.message && x.message.length < 100 ? x.message : 'Não consegui abrir. Tente de novo.'); setO(false); } };
  useEffect(() => { if (auto) vai(auto); }, []);
  return <form class="e16" onSubmit={e => { e.preventDefault(); if (ok && !oc) vai(s); }}><Campo rot="Senha" val={s} on={x => { setS(formataSenha(x)); setE(null); }} placeholder="XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellcheck={false} enterkeyhint="go" />{erro && <p class="pq" role="alert" style="color:var(--cuida)">{erro}</p>}<button type="submit" class="bt pri lar" disabled={!ok || oc}>{oc ? 'Abrindo seus dados…' : 'Abrir meus dados'}</button></form>;
}
const chegou = r => { ir('plano'); avisar(r && r.guardado ? 'Dieta incluída. A anterior ficou guardada no Plano.' : 'Dieta incluída'); };
export function FolhaSenha({ auto, dieta }) { if (dieta) return <Folha t="Receber a dieta"><p class="t2 pq" style="margin-bottom:16px">Digite a sua senha, a mesma de antes. Nas próximas vezes não vai precisar.</p><EntraSenha depois={() => fechaE(1, () => chegou(cfg('inicio').resumo))} /></Folha>; return <Folha t="Trazer meus dados"><p class="t2 pq" style="margin-bottom:16px">Entram seu perfil, as bioimpedâncias, a dieta, as receitas e o treino. Nada do que você já registrou aqui é apagado.</p><EntraSenha auto={auto} depois={() => fechaE(1, entrou)} /></Folha>; }
export function AvisoDieta() { const [oc, setO] = useState(false); if (!novidade()) return null; const vai = async () => { setO(true); const r = await atualizaPacote(); setO(false); if (r) chegou(r); else abre(FolhaSenha, { dieta: 1 }); }; return <div class="pan ap" style="margin-bottom:14px"><div class="fx topo"><I n="plano" style="color:var(--ac);margin-top:2px" /><div class="cr"><span class="ft" style="display:block">Sua dieta chegou</span><p class="t2 pq" style="margin-top:2px">Com as quantidades que você mandou. Ela entra no lugar do rascunho.</p><Bt pri pe style="margin-top:12px" disabled={oc} onClick={vai}>{oc ? 'Buscando…' : 'Receber a dieta'}</Bt></div></div></div>; }
export function AvisoSenha() { const i = cfg('inicio'); if (i.link || i.semSenha) return null; return <div class="pan ap" style="margin-bottom:14px"><div class="fx topo"><I n="balanca" style="color:var(--ac);margin-top:2px" /><div class="cr"><span class="ft" style="display:block">Seus dados ainda não entraram aqui</span><p class="t2 pq" style="margin-top:2px">Com a senha, aparecem seu perfil, a dieta e o treino.</p><div class="fx qb g8" style="margin-top:12px"><Bt pri pe onClick={() => abre(FolhaSenha, {})}>Digitar senha</Bt><Bt pe onClick={() => setCfg('inicio', { ...i, semSenha: true })}>Agora não</Bt></div></div></div></div>; }
