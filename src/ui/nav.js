// Navegação com o botão "voltar" do Android funcionando: cada tela e cada folha entra no histórico
import { useEffect, useState } from 'preact/hooks';
import { assina } from '../lib/db.js';
export const N = { tela: 'hoje', args: {}, folhas: [], toast: null };
const ouv = new Set(); const avisa = () => ouv.forEach(f => f());
let seq = 0, tt = null;
export function usaNav() { const [, s] = useState(0); useEffect(() => { const f = () => s(x => x + 1); ouv.add(f); return () => ouv.delete(f); }, []); return N; }
export function usaDados() { const [v, s] = useState(0); useEffect(() => assina(() => s(x => x + 1)), []); return v; }
const est = () => ({ tela: N.tela, args: N.args, n: N.folhas.length, app: 1 });
export function inicia(tela = 'hoje', args = {}) { N.tela = tela; N.args = args; history.replaceState(est(), ''); addEventListener('popstate', e => { const s = e.state; if (!s || !s.app) return; while (N.folhas.length > s.n) N.folhas.pop(); if (N.tela !== s.tela || JSON.stringify(N.args) !== JSON.stringify(s.args)) { N.tela = s.tela; N.args = s.args || {}; scrollTo(0, 0); } avisa(); }); }
export function ir(tela, args = {}) { const n = N.folhas.length; const vai = () => { if (N.tela === tela && JSON.stringify(N.args) === JSON.stringify(args)) return avisa(); N.tela = tela; N.args = args; history.pushState(est(), ''); scrollTo(0, 0); avisa(); }; if (n) { N.folhas = []; addEventListener('popstate', vai, { once: true }); history.go(-n); } else vai(); }
export const troca = args => { N.args = { ...N.args, ...args }; history.replaceState(est(), ''); avisa(); };
export function abre(Comp, props = {}) { N.folhas.push({ id: ++seq, Comp, props }); history.pushState(est(), ''); avisa(); }
export const fecha = () => history.back();
// fecha n folhas e depois faz algo (o voltar do navegador é assíncrono)
export function fechaE(n, f) { if (f) addEventListener('popstate', () => setTimeout(f, 0), { once: true }); history.go(-n); }
export const volta = () => history.back();
export function avisar(t, acao) { clearTimeout(tt); N.toast = { t, acao }; avisa(); tt = setTimeout(() => { N.toast = null; avisa(); }, acao ? 6000 : 2600); }
export const tiraAviso = () => { clearTimeout(tt); N.toast = null; avisa(); };
