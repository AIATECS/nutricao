package com.aiatecs.nutricao.ponte;

import android.health.connect.HealthConnectException;
import android.os.OutcomeReceiver;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Transforma a resposta assíncrona do Health Connect em um valor. */
final class Espera<R> implements OutcomeReceiver<R, HealthConnectException> {
    private final CountDownLatch fim = new CountDownLatch(1);
    private R valor;
    private HealthConnectException erro;

    @Override public void onResult(R r) { valor = r; fim.countDown(); }
    @Override public void onError(HealthConnectException e) { erro = e; fim.countDown(); }

    R pega() throws Exception {
        if (!fim.await(25, TimeUnit.SECONDS)) throw new Exception("demorou demais para responder");
        if (erro != null) throw erro;
        return valor;
    }
}
