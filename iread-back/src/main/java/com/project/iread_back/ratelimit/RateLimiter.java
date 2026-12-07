package com.project.iread_back.ratelimit;

import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.EstimationProbe;
import lombok.extern.slf4j.Slf4j;

import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Contadores por regla e IP (token bucket de Bucket4j), en memoria.
 *
 * Con una sola instancia del servidor es suficiente; con varias, cada una contaría por separado
 * y habría que llevar los contadores a Redis (bucket4j-redis).
 */
@Slf4j
public class RateLimiter {

    /** Si se superan, se limpian en el momento (protege la memoria ante muchas IPs distintas). */
    static final int MAX_TRACKED_KEYS = 50_000;

    private final Map<String, Entry> buckets = new ConcurrentHashMap<>();

    /** Gasta una unidad. Vacío si se permite; si no, cuánto falta para poder reintentar. */
    public Optional<Duration> tryConsume(RateLimitRule rule, String clientIp) {
        ConsumptionProbe probe = bucket(rule, clientIp).tryConsumeAndReturnRemaining(1);
        return probe.isConsumed() ? Optional.empty() : Optional.of(Duration.ofNanos(probe.getNanosToWaitForRefill()));
    }

    /** Sin gastar nada: vacío si aún le quedan intentos; si no, cuánto falta para el siguiente. */
    public Optional<Duration> blockedFor(RateLimitRule rule, String clientIp) {
        Entry entry = buckets.get(key(rule, clientIp));
        if (entry == null) {
            return Optional.empty();
        }
        EstimationProbe probe = entry.bucket().estimateAbilityToConsume(1);
        return probe.canBeConsumed() ? Optional.empty() : Optional.of(Duration.ofNanos(probe.getNanosToWaitForRefill()));
    }

    /** Registra un intento rechazado (reglas que solo cuentan fallos). */
    public void recordFailure(RateLimitRule rule, String clientIp) {
        bucket(rule, clientIp).tryConsume(1);
    }

    /** Olvida los contadores que ya se recuperaron por completo (IPs sin actividad reciente). */
    public void evictIdle() {
        buckets.values().removeIf(Entry::isFull);
    }

    int trackedKeys() {
        return buckets.size();
    }

    private Bucket bucket(RateLimitRule rule, String clientIp) {
        if (buckets.size() >= MAX_TRACKED_KEYS) {
            evictIdle();
            if (buckets.size() >= MAX_TRACKED_KEYS) {
                log.warn("Rate limiting: {} IPs con intentos recientes", buckets.size());
            }
        }
        return buckets.computeIfAbsent(key(rule, clientIp), k -> Entry.of(rule.limit())).bucket();
    }

    private static String key(RateLimitRule rule, String clientIp) {
        return rule.name() + '|' + clientIp;
    }

    private record Entry(Bucket bucket, int capacity) {

        static Entry of(RateLimitProperties.Limit limit) {
            Bucket bucket = Bucket.builder()
                    .addLimit(l -> l.capacity(limit.capacity()).refillGreedy(limit.capacity(), limit.period()))
                    .build();
            return new Entry(bucket, limit.capacity());
        }

        boolean isFull() {
            return bucket.getAvailableTokens() >= capacity;
        }
    }
}
