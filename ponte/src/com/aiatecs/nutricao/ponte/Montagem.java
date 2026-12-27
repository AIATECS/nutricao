package com.aiatecs.nutricao.ponte;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/** Junta o que foi lido e escreve o JSON. Sem nada do Android, para poder ser testado fora do celular. */
final class Montagem {
    static final class Trecho { long ini, fim; double v; String app; Trecho(long i, long f, double v, String a) { ini = i; fim = f; this.v = v; app = a; } }
    static final class Exerc { long ini, fim; String tipo, titulo, app; Double kcal, km, fc, fcmax; Exerc(long i, long f, String t, String n, String a) { ini = i; fim = f; tipo = t; titulo = n; app = a; } }
    static final class Sono { long ini, fim; String app; double prof, leve, rem, acord, outro; Sono(long i, long f, String a) { ini = i; fim = f; app = a; } double dormido() { double s = prof + leve + rem + outro; return s > 0 ? s : (fim - ini) / 60000d - acord; } }
    static final class Medida { long ts; String app, campo; double v; Medida(long t, String a, String c, double v) { ts = t; app = a; campo = c; this.v = v; } }

    static final String SAMSUNG = "com.sec.android.app.shealth";
    final TreeMap<String, Map<String, Object>> dias = new TreeMap<String, Map<String, Object>>();
    final List<Exerc> exerc = new ArrayList<Exerc>();
    final List<Trecho> total = new ArrayList<Trecho>(), ativas = new ArrayList<Trecho>(), dist = new ArrayList<Trecho>();
    final List<Sono> sono = new ArrayList<Sono>();
    final List<Medida> corpo = new ArrayList<Medida>();
    final List<String> perm = new ArrayList<String>(), erros = new ArrayList<String>();

    void dia(String iso, String campo, double v, int casas) {
        if (!(v > 0)) return;
        Map<String, Object> d = dias.get(iso);
        if (d == null) { d = new LinkedHashMap<String, Object>(); dias.put(iso, d); }
        d.put(campo, arred(v, casas));
    }

    /**
     * O total por dia do Health Connect deixa de fora os aplicativos que não estão na lista de prioridade do celular.
     * Aqui entra o total do Samsung Health (ou, se o dia veio vazio, o do aplicativo com mais registros). Vale o maior; nunca soma um com o outro.
     */
    void reforca(String campo, List<Trecho> l, ZoneId z, String desde, int casas) {
        TreeMap<String, Map<String, Double>> t = new TreeMap<String, Map<String, Double>>();
        for (Trecho x : l) {
            long a = x.ini;
            do {
                LocalDate d = Instant.ofEpochMilli(a).atZone(z).toLocalDate(); long b = Math.min(x.fim, d.plusDays(1).atStartOfDay(z).toInstant().toEpochMilli());
                double v = x.fim > x.ini ? x.v * (b - a) / (double) (x.fim - x.ini) : x.v; String k = d.toString();
                Map<String, Double> m = t.get(k); if (m == null) { m = new LinkedHashMap<String, Double>(); t.put(k, m); }
                Double s = m.get(x.app); m.put(x.app, (s == null ? 0 : s) + v); a = b;
            } while (a < x.fim);
        }
        for (Map.Entry<String, Map<String, Double>> e : t.entrySet()) {
            if (e.getKey().compareTo(desde) < 0) continue;
            Map<String, Object> d = dias.get(e.getKey()); Object o = d == null ? null : d.get(campo); double atual = o == null ? 0 : ((Number) o).doubleValue(); Double sam = e.getValue().get(SAMSUNG); double alvo = 0;
            if (sam != null) alvo = sam; else if (atual == 0) for (double v : e.getValue().values()) alvo = Math.max(alvo, v);
            if (alvo > atual) dia(e.getKey(), campo, alvo, casas);
        }
    }

    /** soma os trechos que caem dentro da atividade, na proporção da sobreposição, preferindo o mesmo aplicativo */
    static Double soma(List<Trecho> l, Exerc e) {
        for (int passo = 0; passo < 2; passo++) {
            double s = 0;
            for (Trecho t : l) {
                boolean mesmo = t.app != null && t.app.equals(e.app);
                if (passo == 0 != mesmo) continue;
                long a = Math.max(t.ini, e.ini), b = Math.min(t.fim, e.fim);
                if (b <= a) continue;
                double fr = t.fim > t.ini ? (b - a) / (double) (t.fim - t.ini) : 1;
                // um resumo do dia inteiro não descreve uma atividade
                if (t.fim - t.ini > 3 * Math.max(e.fim - e.ini, 600000L)) continue;
                s += t.v * fr;
            }
            if (s > 0) return s;
        }
        return null;
    }

    /** leituras do mesmo aplicativo com até 2 minutos de diferença formam uma avaliação só */
    List<Map<String, Object>> avaliacoes() {
        Collections.sort(corpo, new Comparator<Medida>() { public int compare(Medida a, Medida b) { return a.ts < b.ts ? -1 : a.ts > b.ts ? 1 : 0; } });
        List<Map<String, Object>> o = new ArrayList<Map<String, Object>>();
        for (Medida m : corpo) {
            Map<String, Object> alvo = null;
            for (int i = o.size() - 1; i >= 0 && alvo == null; i--) {
                Map<String, Object> x = o.get(i);
                if (m.ts - (Long) x.get("ts") > 120000L) break;
                if (m.app.equals(x.get("app")) && !x.containsKey(m.campo)) alvo = x;
            }
            if (alvo == null) { alvo = new LinkedHashMap<String, Object>(); alvo.put("ts", m.ts); alvo.put("app", m.app); o.add(alvo); }
            alvo.put(m.campo, arred(m.v, m.campo.equals("tmb") ? 0 : 2));
        }
        List<Map<String, Object>> r = new ArrayList<Map<String, Object>>();
        for (Map<String, Object> x : o) if (x.containsKey("peso")) r.add(x);
        return r;
    }

    String json(long agora, String tz) {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("v", 1); o.put("src", "ponte"); o.put("em", agora); o.put("tz", tz); o.put("dias", dias);
        List<Object> ex = new ArrayList<Object>();
        for (Exerc e : exerc) {
            if (e.fim - e.ini < 60000L) continue;
            Map<String, Object> x = new LinkedHashMap<String, Object>();
            x.put("ini", e.ini); x.put("min", arred((e.fim - e.ini) / 60000d, 1)); x.put("tipo", e.tipo);
            if (e.titulo != null && e.titulo.length() > 0) x.put("titulo", e.titulo);
            Double k = e.kcal != null ? e.kcal : soma(total, e); if (k == null) k = soma(ativas, e); if (k != null) x.put("kcal", arred(k, 0));
            Double d = e.km != null ? e.km : soma(dist, e); if (d != null) x.put("km", arred(d, 2));
            if (e.fc != null) x.put("fc", arred(e.fc, 0)); if (e.fcmax != null) x.put("fcmax", arred(e.fcmax, 0));
            ex.add(x);
        }
        o.put("exerc", ex);
        List<Object> so = new ArrayList<Object>();
        for (Sono s : sono) {
            double m = s.dormido(); if (m < 30) continue;
            Map<String, Object> x = new LinkedHashMap<String, Object>(); x.put("ini", s.ini); x.put("fim", s.fim); x.put("min", arred(m, 0));
            if (s.prof + s.leve + s.rem > 0) { Map<String, Object> f = new LinkedHashMap<String, Object>(); f.put("prof", arred(s.prof, 0)); f.put("leve", arred(s.leve, 0)); f.put("rem", arred(s.rem, 0)); f.put("acord", arred(s.acord, 0)); x.put("fases", f); }
            so.add(x);
        }
        o.put("sono", so); o.put("corpo", avaliacoes()); o.put("perm", perm); o.put("erros", erros);
        StringBuilder b = new StringBuilder(); escreve(b, o); return b.toString();
    }

    static double arred(double v, int c) { double f = Math.pow(10, c); return Math.round(v * f) / f; }

    static void escreve(StringBuilder b, Object o) {
        if (o == null) b.append("null");
        else if (o instanceof Map) { b.append('{'); boolean p = true; for (Map.Entry<?, ?> e : ((Map<?, ?>) o).entrySet()) { if (!p) b.append(','); p = false; escreve(b, String.valueOf(e.getKey())); b.append(':'); escreve(b, e.getValue()); } b.append('}'); }
        else if (o instanceof List) { b.append('['); boolean p = true; for (Object x : (List<?>) o) { if (!p) b.append(','); p = false; escreve(b, x); } b.append(']'); }
        else if (o instanceof Double) { double d = (Double) o; if (Double.isNaN(d) || Double.isInfinite(d)) b.append("null"); else if (d == Math.rint(d) && Math.abs(d) < 1e15) b.append((long) d); else b.append(d); }
        else if (o instanceof Number || o instanceof Boolean) b.append(o);
        else { b.append('"'); String s = String.valueOf(o); for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); if (c == '"' || c == '\\') b.append('\\').append(c); else if (c < 32) b.append(String.format("\\u%04x", (int) c)); else b.append(c); } b.append('"'); }
    }
}
