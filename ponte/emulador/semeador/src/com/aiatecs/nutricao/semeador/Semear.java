package com.aiatecs.nutricao.semeador;

import android.app.Activity;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.*;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.units.*;
import android.os.Bundle;
import android.os.OutcomeReceiver;
import android.util.Log;
import android.widget.TextView;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;

/** Grava dez dias inventados no Health Connect. */
public class Semear extends Activity {
    private final List<Record> l = new ArrayList<Record>();
    private final ZoneId z = ZoneId.systemDefault();
    private Metadata md() { return new Metadata.Builder().build(); }
    private Instant em(int diasAtras, int h, int m) { return LocalDate.now(z).minusDays(diasAtras).atTime(LocalTime.of(h, m)).atZone(z).toInstant(); }

    @Override protected void onCreate(Bundle s) {
        super.onCreate(s); final TextView t = new TextView(this); t.setText("Semeando"); setContentView(t);
        try {
            for (int d = 1; d <= 9; d++) {
                l.add(new StepsRecord.Builder(md(), em(d, 8, 0), em(d, 8, 30), 2500).build()); l.add(new StepsRecord.Builder(md(), em(d, 12, 0), em(d, 12, 40), 3200).build());
                l.add(new DistanceRecord.Builder(md(), em(d, 8, 0), em(d, 8, 30), Length.fromMeters(1800)).build()); l.add(new DistanceRecord.Builder(md(), em(d, 12, 0), em(d, 12, 40), Length.fromMeters(2400)).build());
                l.add(new RestingHeartRateRecord.Builder(md(), em(d, 7, 0), 58).build()); l.add(new HydrationRecord.Builder(md(), em(d, 10, 0), em(d, 10, 1), Volume.fromLiters(1.2)).build());
                Instant a = em(d, 23, 30).minus(Duration.ofDays(1)); List<SleepSessionRecord.Stage> es = new ArrayList<SleepSessionRecord.Stage>(); int[][] f = {{SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_LIGHT, 120}, {SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_DEEP, 75}, {SleepSessionRecord.StageType.STAGE_TYPE_AWAKE, 15}, {SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_REM, 90}, {SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_LIGHT, 135}}; Instant c = a;
                for (int[] x : f) { Instant n = c.plus(Duration.ofMinutes(x[1])); es.add(new SleepSessionRecord.Stage(c, n, x[0])); c = n; }
                l.add(new SleepSessionRecord.Builder(md(), a, c).setStages(es).build());
                if (d == 1 || d == 3 || d == 5) { l.add(new ExerciseSessionRecord.Builder(md(), em(d, 18, 30), em(d, 19, 25), ExerciseSessionType.EXERCISE_SESSION_TYPE_STRENGTH_TRAINING).setTitle("Musculação").build()); l.add(new TotalCaloriesBurnedRecord.Builder(md(), em(d, 18, 30), em(d, 19, 25), Energy.fromCalories(230000)).build()); bate(d, 18, 30, 55, 118); }
                if (d <= 5) { l.add(new ExerciseSessionRecord.Builder(md(), em(d, 19, 30), em(d, 20, 5), ExerciseSessionType.EXERCISE_SESSION_TYPE_ELLIPTICAL).build()); l.add(new ActiveCaloriesBurnedRecord.Builder(md(), em(d, 19, 30), em(d, 20, 5), Energy.fromCalories(210000)).build()); bate(d, 19, 30, 35, 138); }
            }
            l.add(new WeightRecord.Builder(md(), em(2, 7, 10), Mass.fromGrams(60200)).build()); l.add(new BodyFatRecord.Builder(md(), em(2, 7, 10), Percentage.fromValue(26)).build()); l.add(new LeanBodyMassRecord.Builder(md(), em(2, 7, 10), Mass.fromGrams(44500)).build()); l.add(new BasalMetabolicRateRecord.Builder(md(), em(2, 7, 10), Power.fromWatts(1332 * 0.0484259259)).build());
            getSystemService(HealthConnectManager.class).insertRecords(l, getMainExecutor(), new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
                @Override public void onResult(InsertRecordsResponse r) { Log.i("SEMEADOR", "ok " + r.getRecords().size()); t.setText("ok " + r.getRecords().size()); }
                @Override public void onError(HealthConnectException e) { Log.e("SEMEADOR", "erro " + e.getErrorCode() + " " + e.getMessage()); t.setText("erro " + e.getMessage()); }
            });
        } catch (Throwable e) { Log.e("SEMEADOR", "erro " + e, e); t.setText("erro " + e); }
    }
    private void bate(int d, int h, int m, int min, int bpm) { List<HeartRateRecord.HeartRateSample> a = new ArrayList<HeartRateRecord.HeartRateSample>(); Instant i = em(d, h, m); for (int k = 0; k < min; k++) a.add(new HeartRateRecord.HeartRateSample(bpm + (k % 2 == 0 ? 10 : -10), i.plus(Duration.ofMinutes(k)))); l.add(new HeartRateRecord.Builder(md(), i, i.plus(Duration.ofMinutes(min)), a).build()); }
}
