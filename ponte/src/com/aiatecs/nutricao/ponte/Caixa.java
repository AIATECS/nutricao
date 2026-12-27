package com.aiatecs.nutricao.ponte;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.zip.GZIPOutputStream;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** Comprime e cifra com a chave de uso único criada pelo app de nutrição: iv(12) + AES-GCM(gzip(texto)). */
final class Caixa {
    private Caixa() { }

    static byte[] chave(String b64u) {
        byte[] k = Base64.getUrlDecoder().decode(b64u);
        if (k.length != 32) throw new IllegalArgumentException("chave");
        return k;
    }

    static String fecha(String texto, byte[] chave) throws IOException, GeneralSecurityException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        GZIPOutputStream z = new GZIPOutputStream(b);
        z.write(texto.getBytes(StandardCharsets.UTF_8));
        z.close();
        byte[] iv = new byte[12];
        new SecureRandom().nextBytes(iv);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(chave, "AES"), new GCMParameterSpec(128, iv));
        byte[] x = c.doFinal(b.toByteArray());
        byte[] o = new byte[12 + x.length];
        System.arraycopy(iv, 0, o, 0, 12);
        System.arraycopy(x, 0, o, 12, x.length);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(o);
    }
}
