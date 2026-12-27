package com.aiatecs.nutricao.ponte;

/** Monta um dia de exemplo e cifra com a chave recebida. O teste em JavaScript abre e confere. */
public final class Teste {
    public static void main(String[] a) throws Exception {
        String sh = "com.sec.android.app.shealth"; long d = Long.parseLong(a[1]), h = 3600000L, m = 60000L; Montagem x = new Montagem();
        x.dia("2026-12-20", "passos", 8123, 0); x.dia("2026-12-20", "dist", 5.8374, 2); x.dia("2026-12-20", "fcMed", 71, 0); x.dia("2026-12-21", "passos", 0, 0);
        // elíptico de 20 min com calorias do próprio relógio; outro app registrou o mesmo período e não pode somar
        Montagem.Exerc e = new Montagem.Exerc(d + 18 * h, d + 18 * h + 20 * m, "eliptico", null, sh); e.fc = 131.6; e.fcmax = 157d; x.exerc.add(e);
        x.total.add(new Montagem.Trecho(d + 18 * h, d + 18 * h + 20 * m, 168.4, sh)); x.total.add(new Montagem.Trecho(d + 18 * h, d + 18 * h + 20 * m, 190, "com.outro.app")); x.total.add(new Montagem.Trecho(d, d + 24 * h, 1900, sh)); x.dist.add(new Montagem.Trecho(d + 18 * h + 10 * m, d + 18 * h + 30 * m, 2.0, sh));
        x.exerc.add(new Montagem.Exerc(d + 19 * h, d + 19 * h + 55 * m, "musculacao", "Treino \"A\"\n", sh)); x.exerc.add(new Montagem.Exerc(d + 20 * h, d + 20 * h + 20000L, "caminhada", null, sh));
        Montagem.Sono s = new Montagem.Sono(d - 2 * h, d + 5 * h, sh); s.prof = 70; s.leve = 230; s.rem = 85; s.acord = 35; x.sono.add(s);
        x.corpo.add(new Montagem.Medida(d + 7 * h + 30000L, sh, "pg", 29.87)); x.corpo.add(new Montagem.Medida(d + 7 * h, sh, "peso", 54.6234)); x.corpo.add(new Montagem.Medida(d + 7 * h, sh, "tmb", 1199.6)); x.corpo.add(new Montagem.Medida(d + 9 * h, sh, "pg", 31)); x.corpo.add(new Montagem.Medida(d + 7 * h + 1000L, "com.balanca", "peso", 55.1));
        x.perm.add("READ_STEPS"); x.erros.add("Sono: teste"); System.out.println(Caixa.fecha(x.json(d + 21 * h, "America/Sao_Paulo"), Caixa.chave(a[0])));
    }
}
