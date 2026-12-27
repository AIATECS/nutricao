package com.aiatecs.nutricao.ponte;

import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.AggregateRecordsResponse;
import android.health.connect.HealthConnectManager;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.ActiveCaloriesBurnedRecord;
import android.health.connect.datatypes.AggregationType;
import android.health.connect.datatypes.BasalMetabolicRateRecord;
import android.health.connect.datatypes.BodyFatRecord;
import android.health.connect.datatypes.BodyWaterMassRecord;
import android.health.connect.datatypes.DistanceRecord;
import android.health.connect.datatypes.ExerciseSessionRecord;
import android.health.connect.datatypes.ExerciseSessionType;
import android.health.connect.datatypes.HeartRateRecord;
import android.health.connect.datatypes.HydrationRecord;
import android.health.connect.datatypes.LeanBodyMassRecord;
import android.health.connect.datatypes.Record;
import android.health.connect.datatypes.RestingHeartRateRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.TotalCaloriesBurnedRecord;
import android.health.connect.datatypes.WeightRecord;
import android.health.connect.datatypes.units.Energy;
import android.health.connect.datatypes.units.Length;
import android.health.connect.datatypes.units.Volume;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/** Lê o Health Connect. Cada tipo é independente: se um falhar ou não tiver permissão, os outros seguem. */
final class Leitor {
    interface Aviso { void diz(String t); }
    interface Tem { boolean permissao(String curta); }
    private interface Numero<T> { double de(T v); }

    private final HealthConnectManager hc;
    private final Executor exec = Executors.newSingleThreadExecutor();
    private final Montagem m = new Montagem();
    private final Aviso aviso;
    private final Tem tem;
    private Instant de, ate;
    private LocalDateTime deL, ateL;

    Leitor(HealthConnectManager hc, Aviso a, Tem t) { this.hc = hc; aviso = a; tem = t; }

    private static final Numero<Long> LONGO = new Numero<Long>() { public double de(Long v) { return v; } };
    private static final Numero<Energy> KCAL = new Numero<Energy>() { public double de(Energy v) { return v.getInCalories() / 1000d; } };
    private static final Numero<Length> KM = new Numero<Length>() { public double de(Length v) { return v.getInMeters() / 1000d; } };
    private static final Numero<Volume> ML = new Numero<Volume>() { public double de(Volume v) { return v.getInLiters() * 1000d; } };

    private boolean pode(String perm, String nome) { if (!tem.permissao(perm)) return false; m.perm.add(perm); aviso.diz(nome); return true; }
    private void falhou(String nome, Exception e) { String x = e.getMessage(); m.erros.add(nome + ": " + (x == null ? e.getClass().getSimpleName() : x)); }

    private <T> void porDia(AggregationType<T> tipo, Numero<T> n, String campo, int casas) throws Exception {
        AggregateRecordsRequest<T> q = new AggregateRecordsRequest.Builder<T>(new LocalTimeRangeFilter.Builder().setStartTime(deL).setEndTime(ateL).build()).addAggregationType(tipo).build();
        Espera<List<AggregateRecordsGroupedByPeriodResponse<T>>> e = new Espera<List<AggregateRecordsGroupedByPeriodResponse<T>>>();
        hc.aggregateGroupByPeriod(q, Period.ofDays(1), exec, e);
        for (AggregateRecordsGroupedByPeriodResponse<T> r : e.pega()) { T v = r.get(tipo); if (v != null) m.dia(r.getStartTime().toLocalDate().toString(), campo, n.de(v), casas); }
    }
    private <T> Double noTrecho(AggregationType<T> tipo, Numero<T> n, long a, long b) throws Exception {
        AggregateRecordsRequest<T> q = new AggregateRecordsRequest.Builder<T>(new TimeInstantRangeFilter.Builder().setStartTime(Instant.ofEpochMilli(a)).setEndTime(Instant.ofEpochMilli(b)).build()).addAggregationType(tipo).build();
        Espera<AggregateRecordsResponse<T>> e = new Espera<AggregateRecordsResponse<T>>(); hc.aggregate(q, exec, e); T v = e.pega().get(tipo); return v == null ? null : n.de(v);
    }
    private <T extends Record> List<T> registros(Class<T> c) throws Exception {
        List<T> o = new ArrayList<T>(); long pag = -1;
        do {
            ReadRecordsRequestUsingFilters.Builder<T> b = new ReadRecordsRequestUsingFilters.Builder<T>(c).setTimeRangeFilter(new TimeInstantRangeFilter.Builder().setStartTime(de).setEndTime(ate).build()).setPageSize(1000);
            if (pag != -1) b.setPageToken(pag); else b.setAscending(true);
            Espera<ReadRecordsResponse<T>> e = new Espera<ReadRecordsResponse<T>>(); hc.readRecords(b.build(), exec, e);
            ReadRecordsResponse<T> r = e.pega(); o.addAll(r.getRecords()); pag = r.getNextPageToken();
        } while (pag != -1 && o.size() < 60000);
        return o;
    }
    private static String app(Record r) { String p = r.getMetadata().getDataOrigin().getPackageName(); return p == null ? "" : p; }

    String le(int dias) {
        ZoneId z = ZoneId.systemDefault(); LocalDate h = LocalDate.now(z); deL = h.minusDays(dias - 1).atStartOfDay(); ateL = h.plusDays(1).atStartOfDay(); de = deL.atZone(z).toInstant(); ate = Instant.now();
        if (pode("READ_STEPS", "Passos")) try { porDia(StepsRecord.STEPS_COUNT_TOTAL, LONGO, "passos", 0); List<Montagem.Trecho> l = new ArrayList<Montagem.Trecho>(); for (StepsRecord r : registros(StepsRecord.class)) l.add(new Montagem.Trecho(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), r.getCount(), app(r))); m.reforca("passos", l, z, deL.toLocalDate().toString(), 0); } catch (Exception e) { falhou("Passos", e); }
        if (pode("READ_DISTANCE", "Distância")) try { porDia(DistanceRecord.DISTANCE_TOTAL, KM, "dist", 2); for (DistanceRecord r : registros(DistanceRecord.class)) m.dist.add(new Montagem.Trecho(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), KM.de(r.getDistance()), app(r))); m.reforca("dist", m.dist, z, deL.toLocalDate().toString(), 2); } catch (Exception e) { falhou("Distância", e); }
        if (pode("READ_ACTIVE_CALORIES_BURNED", "Calorias ativas")) try { porDia(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL, KCAL, "kcalAtivas", 0); for (ActiveCaloriesBurnedRecord r : registros(ActiveCaloriesBurnedRecord.class)) m.ativas.add(new Montagem.Trecho(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), KCAL.de(r.getEnergy()), app(r))); m.reforca("kcalAtivas", m.ativas, z, deL.toLocalDate().toString(), 0); } catch (Exception e) { falhou("Calorias ativas", e); }
        if (pode("READ_TOTAL_CALORIES_BURNED", "Calorias totais")) try { for (TotalCaloriesBurnedRecord r : registros(TotalCaloriesBurnedRecord.class)) m.total.add(new Montagem.Trecho(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), KCAL.de(r.getEnergy()), app(r))); } catch (Exception e) { falhou("Calorias totais", e); }
        boolean fc = pode("READ_HEART_RATE", "Batimentos"); if (fc) try { porDia(HeartRateRecord.BPM_AVG, LONGO, "fcMed", 0); porDia(HeartRateRecord.BPM_MAX, LONGO, "fcMax", 0); } catch (Exception e) { falhou("Batimentos", e); }
        if (pode("READ_RESTING_HEART_RATE", "Batimento em repouso")) try { porDia(RestingHeartRateRecord.BPM_AVG, LONGO, "fcRep", 0); } catch (Exception e) { falhou("Batimento em repouso", e); }
        if (pode("READ_EXERCISE", "Atividades")) try {
            for (ExerciseSessionRecord r : registros(ExerciseSessionRecord.class)) {
                Montagem.Exerc e = new Montagem.Exerc(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), tipo(r.getExerciseType()), r.getTitle() == null ? null : r.getTitle().toString(), app(r));
                if (fc) try { e.fc = noTrecho(HeartRateRecord.BPM_AVG, LONGO, e.ini, e.fim); e.fcmax = noTrecho(HeartRateRecord.BPM_MAX, LONGO, e.ini, e.fim); } catch (Exception x) { /* atividade sem batimentos */ }
                m.exerc.add(e);
            }
        } catch (Exception e) { falhou("Atividades", e); }
        if (pode("READ_SLEEP", "Sono")) try {
            for (SleepSessionRecord r : registros(SleepSessionRecord.class)) {
                Montagem.Sono s = new Montagem.Sono(r.getStartTime().toEpochMilli(), r.getEndTime().toEpochMilli(), app(r));
                for (SleepSessionRecord.Stage t : r.getStages()) { double min = (t.getEndTime().toEpochMilli() - t.getStartTime().toEpochMilli()) / 60000d; switch (t.getType()) {
                    case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_DEEP: s.prof += min; break; case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_LIGHT: s.leve += min; break; case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING_REM: s.rem += min; break; case SleepSessionRecord.StageType.STAGE_TYPE_SLEEPING: s.outro += min; break;
                    case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE: case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE_IN_BED: case SleepSessionRecord.StageType.STAGE_TYPE_AWAKE_OUT_OF_BED: s.acord += min; break; default: break; } }
                m.sono.add(s);
            }
        } catch (Exception e) { falhou("Sono", e); }
        if (pode("READ_WEIGHT", "Peso")) try { for (WeightRecord r : registros(WeightRecord.class)) med(r.getTime(), r, "peso", r.getWeight().getInGrams() / 1000d); } catch (Exception e) { falhou("Peso", e); }
        if (pode("READ_BODY_FAT", "Gordura corporal")) try { for (BodyFatRecord r : registros(BodyFatRecord.class)) med(r.getTime(), r, "pg", r.getPercentage().getValue()); } catch (Exception e) { falhou("Gordura corporal", e); }
        if (pode("READ_LEAN_BODY_MASS", "Massa magra")) try { for (LeanBodyMassRecord r : registros(LeanBodyMassRecord.class)) med(r.getTime(), r, "mlg", r.getMass().getInGrams() / 1000d); } catch (Exception e) { falhou("Massa magra", e); }
        if (pode("READ_BODY_WATER_MASS", "Água corporal")) try { for (BodyWaterMassRecord r : registros(BodyWaterMassRecord.class)) med(r.getTime(), r, "agua", r.getBodyWaterMass().getInGrams() / 1000d); } catch (Exception e) { falhou("Água corporal", e); }
        // 1 watt = 20,65 kcal por dia
        if (pode("READ_BASAL_METABOLIC_RATE", "Metabolismo basal")) try { for (BasalMetabolicRateRecord r : registros(BasalMetabolicRateRecord.class)) med(r.getTime(), r, "tmb", r.getBasalMetabolicRate().getInWatts() / 0.0484259259d); } catch (Exception e) { falhou("Metabolismo basal", e); }
        if (pode("READ_HYDRATION", "Água")) try { porDia(HydrationRecord.VOLUME_TOTAL, ML, "aguaSaude", 0); } catch (Exception e) { falhou("Água", e); }
        return m.json(System.currentTimeMillis(), z.getId());
    }
    private void med(Instant t, Record r, String campo, double v) { m.corpo.add(new Montagem.Medida(t.toEpochMilli(), app(r), campo, v)); }

    static String tipo(int t) {
        switch (t) {
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_STRENGTH_TRAINING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_WEIGHTLIFTING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_CALISTHENICS: return "musculacao";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_WALKING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_HIKING: return "caminhada";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING: return "rua";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_RUNNING_TREADMILL: return "esteira";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_BIKING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_BIKING_STATIONARY: return "bike";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_ELLIPTICAL: return "eliptico";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_STAIR_CLIMBING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_STAIR_CLIMBING_MACHINE: return "escada";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_ROWING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_ROWING_MACHINE: return "remo";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_BOOT_CAMP: return "hiit";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_DANCING: return "danca";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_SWIMMING_POOL: case ExerciseSessionType.EXERCISE_SESSION_TYPE_SWIMMING_OPEN_WATER: return "natacao";
            case ExerciseSessionType.EXERCISE_SESSION_TYPE_SOCCER: case ExerciseSessionType.EXERCISE_SESSION_TYPE_VOLLEYBALL: case ExerciseSessionType.EXERCISE_SESSION_TYPE_BASKETBALL: case ExerciseSessionType.EXERCISE_SESSION_TYPE_TENNIS: case ExerciseSessionType.EXERCISE_SESSION_TYPE_TABLE_TENNIS: case ExerciseSessionType.EXERCISE_SESSION_TYPE_BADMINTON: case ExerciseSessionType.EXERCISE_SESSION_TYPE_MARTIAL_ARTS: case ExerciseSessionType.EXERCISE_SESSION_TYPE_BOXING: case ExerciseSessionType.EXERCISE_SESSION_TYPE_HANDBALL: case ExerciseSessionType.EXERCISE_SESSION_TYPE_SQUASH: return "esporte";
            default: return "outro";
        }
    }
}
