package com.aiatecs.nutricao.ponte;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ComponentName;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.health.connect.HealthConnectManager;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/** Uma tela só: recebe o pedido do app de nutrição, lê o Health Connect e devolve os dados cifrados a ele. */
public class Principal extends Activity {
    static final String SITE = "aiatecs.github.io", PRE = "android.permission.health.";
    static final String[] TIPOS = {"READ_STEPS", "READ_DISTANCE", "READ_EXERCISE", "READ_HEART_RATE", "READ_RESTING_HEART_RATE", "READ_ACTIVE_CALORIES_BURNED", "READ_TOTAL_CALORIES_BURNED", "READ_SLEEP", "READ_WEIGHT", "READ_BODY_FAT", "READ_LEAN_BODY_MASS", "READ_BODY_WATER_MASS", "READ_BASAL_METABOLIC_RATE", "READ_HYDRATION"};
    private TextView titulo, texto; private Button b1, b2; private Uri volta; private byte[] chave; private String nav = "chrome"; private int dias = 14; private boolean lendo;

    @Override protected void onCreate(Bundle s) { super.onCreate(s); monta(); trata(getIntent()); }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); trata(i); }

    private void trata(Intent i) {
        volta = null; chave = null; Uri u = i == null ? null : i.getData();
        if (u != null && "nutricaoponte".equals(u.getScheme())) {
            try {
                Uri v = Uri.parse(u.getQueryParameter("volta")); String c = v.getPath() == null ? "" : v.getPath();
                // os dados só voltam para o endereço do próprio app
                if (!"https".equals(v.getScheme()) || !SITE.equals(v.getHost()) || v.getPort() != -1 || !(c.startsWith("/nutricao/juliana") || c.startsWith("/nutricao/rodrigo"))) throw new IllegalArgumentException("endereço");
                volta = v.buildUpon().fragment(null).clearQuery().build(); chave = Caixa.chave(u.getQueryParameter("k")); nav = "samsung".equals(u.getQueryParameter("nav")) ? "samsung" : "chrome"; dias = Math.max(1, Math.min(30, Integer.parseInt(u.getQueryParameter("dias"))));
            } catch (Exception e) { volta = null; mostra("Pedido não reconhecido", "Abra o app de nutrição e toque em Sincronizar agora.", "Abrir o app", ABRE, null, null); return; }
            segue(); return;
        }
        mostra("Ponte Nutrição", "Este aplicativo lê o Health Connect, onde o Samsung Health guarda os dados do relógio, e entrega tudo ao app de nutrição deste celular.\n\nEle só lê o que você autorizar e não usa internet.\n\nPara sincronizar, abra o app de nutrição e toque em Sincronizar agora.", "Abrir o app de nutrição", ABRE, "Escolher os dados", PEDE);
    }
    private HealthConnectManager hc() { return getSystemService(HealthConnectManager.class); }
    private boolean tem(String curta) { return checkSelfPermission(PRE + curta) == PackageManager.PERMISSION_GRANTED; }
    private int quantas() { int n = 0; for (String t : TIPOS) if (tem(t)) n++; return n; }

    private void segue() {
        if (hc() == null) { mostra("Health Connect indisponível", "Este celular não oferece o Health Connect do Android 14 ou mais novo.", "Voltar", ABRE, null, null); return; }
        SharedPreferences p = getSharedPreferences("ponte", MODE_PRIVATE);
        if (quantas() == 0 || !p.getBoolean("pediu", false)) { p.edit().putBoolean("pediu", true).apply(); pede(); } else le();
    }
    private void pede() { List<String> l = new ArrayList<String>(); for (String t : TIPOS) if (!tem(t)) l.add(PRE + t); if (l.isEmpty()) { ajustes(); return; } mostra("Escolha os dados", "O Android vai mostrar a lista. Marque o que quiser levar para o app de nutrição.", null, null, null, null); requestPermissions(l.toArray(new String[0]), 7); }
    @Override public void onRequestPermissionsResult(int c, String[] a, int[] r) {
        super.onRequestPermissionsResult(c, a, r); if (c != 7) return;
        if (quantas() == 0) { mostra("Nenhum dado autorizado", "Sem autorização não há o que sincronizar. Se a lista não apareceu, abra o Health Connect e libere a Ponte Nutrição por lá.", "Abrir o Health Connect", AJUSTES, "Tentar de novo", PEDE); return; }
        if (volta != null) le(); else trata(new Intent());
    }
    private void ajustes() { try { startActivity(new Intent(HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS).putExtra(Intent.EXTRA_PACKAGE_NAME, getPackageName())); } catch (Exception e) { startActivity(new Intent(android.provider.Settings.ACTION_SETTINGS)); } }

    private void le() {
        if (lendo) return; lendo = true; mostra("Lendo seu relógio", "Passos", null, null, null, null);
        new Thread(new Runnable() { public void run() {
            String cod = null, erro = null;
            try { String j = new Leitor(hc(), new Leitor.Aviso() { public void diz(final String t) { runOnUiThread(new Runnable() { public void run() { texto.setText(t); } }); } }, new Leitor.Tem() { public boolean permissao(String c) { return tem(c); } }).le(dias); cod = Caixa.fecha(j, chave); } catch (Throwable e) { erro = String.valueOf(e.getMessage()); }
            final String c = cod, er = erro; runOnUiThread(new Runnable() { public void run() { lendo = false; if (c != null) entrega(c); else mostra("Não consegui ler", er + "\n\nTente de novo. Se continuar, confira se o Samsung Health está ligado ao Health Connect.", "Tentar de novo", RELE, "Voltar", ABRE); } });
        } }).start();
    }
    /** volta para o app instalado; se não houver, para o navegador de onde veio */
    private void entrega(String cod) {
        Uri u = Uri.parse(volta + "#ponte=" + cod); Intent v = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (abre(v)) { finish(); return; }
        ((ClipboardManager) getSystemService(CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("ponte", u.toString()));
        mostra("Dados prontos", "Não consegui abrir o app sozinho. Copiei um endereço: cole na barra do navegador onde o app de nutrição está instalado.", "Tentar abrir", ABRE, null, null);
    }
    private boolean abre(Intent v) {
        for (ResolveInfo r : getPackageManager().queryIntentActivities(v, PackageManager.MATCH_ALL)) if (r.activityInfo.packageName.startsWith("org.chromium.webapk")) { try { startActivity(new Intent(v).setComponent(new ComponentName(r.activityInfo.packageName, r.activityInfo.name))); return true; } catch (Exception e) { break; } }
        String[] ps = "samsung".equals(nav) ? new String[] {"com.sec.android.app.sbrowser", "com.android.chrome", null} : new String[] {"com.android.chrome", "com.sec.android.app.sbrowser", null};
        for (String p : ps) try { startActivity(new Intent(v).setPackage(p)); return true; } catch (Exception e) { /* tenta o próximo */ }
        return false;
    }

    private final Runnable ABRE = new Runnable() { public void run() { abre(new Intent(Intent.ACTION_VIEW, volta != null ? volta : Uri.parse("https://" + SITE + "/nutricao/")).addCategory(Intent.CATEGORY_BROWSABLE)); } };
    private final Runnable PEDE = new Runnable() { public void run() { pede(); } }, AJUSTES = new Runnable() { public void run() { ajustes(); } }, RELE = new Runnable() { public void run() { le(); } };

    /* ---------- tela ---------- */
    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private Button botao(boolean claro) { Button b = new Button(this); b.setAllCaps(false); b.setTextSize(16); b.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL)); b.setStateListAnimator(null); GradientDrawable g = new GradientDrawable(); g.setCornerRadius(dp(28)); g.setColor(claro ? 0xFFFFF1EB : 0x1FFFFFFF); b.setBackground(g); b.setTextColor(claro ? 0xFF2B1626 : 0xFFFFF6F2); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(56)); p.topMargin = dp(12); b.setLayoutParams(p); return b; }
    private void monta() {
        LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setGravity(Gravity.CENTER_VERTICAL); c.setPadding(dp(28), dp(48), dp(28), dp(48)); titulo = new TextView(this); titulo.setTextSize(32); titulo.setTextColor(0xFFFFF6F2); titulo.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL)); texto = new TextView(this); texto.setTextSize(16.5f); texto.setTextColor(0xC7FFF0EA); texto.setLineSpacing(0, 1.25f); texto.setPadding(0, dp(14), 0, dp(22)); b1 = botao(true); b2 = botao(false); c.addView(titulo); c.addView(texto); c.addView(b1); c.addView(b2);
        ScrollView s = new ScrollView(this); s.setFillViewport(true); s.setFitsSystemWindows(true); GradientDrawable g = new GradientDrawable(GradientDrawable.Orientation.TOP_BOTTOM, new int[] {0xFF130F28, 0xFF43283F, 0xFF7D5355}); s.setBackground(g); s.addView(c, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)); getWindow().setStatusBarColor(Color.TRANSPARENT); setContentView(s);
    }
    private void mostra(String t, String x, String t1, final Runnable r1, String t2, final Runnable r2) { titulo.setText(t); texto.setText(x); liga(b1, t1, r1); liga(b2, t2, r2); }
    private void liga(Button b, String t, final Runnable r) { b.setVisibility(t == null ? View.GONE : View.VISIBLE); if (t == null) return; b.setText(t); b.setOnClickListener(new View.OnClickListener() { public void onClick(View v) { r.run(); } }); }
}
