package com.chunmyung.saju.security;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/** 짧은 시간에 너무 많이 보내는 것을 막는다. 보낸 시각만 서버 메모리에 하루 동안 두고, DB에는 남기지 않는다 */
@Component
public class RateLimiter {

    private static final long TEN_MINUTES = Duration.ofMinutes(10).toMillis();
    private static final long DAY = Duration.ofDays(1).toMillis();

    private final Map<String, ArrayDeque<Long>> sentTimes = new HashMap<>();

    public record Limit(String key, int perTenMinutes, int perDay) {
    }

    /** 모든 한도에 여유가 있을 때만 이번 것을 세고 true를 준다 */
    public synchronized boolean allow(Limit... limits) {
        long now = System.currentTimeMillis();
        for (Limit limit : limits) {
            ArrayDeque<Long> times = sentTimes.getOrDefault(limit.key(), new ArrayDeque<>());
            if (countSince(times, now - TEN_MINUTES) >= limit.perTenMinutes() || countSince(times, now - DAY) >= limit.perDay()) {
                return false;
            }
        }
        for (Limit limit : limits) {
            sentTimes.computeIfAbsent(limit.key(), key -> new ArrayDeque<>()).addLast(now);
        }
        return true;
    }

    @Scheduled(fixedDelay = 10, timeUnit = TimeUnit.MINUTES)
    public synchronized void forgetYesterday() {
        long dayAgo = System.currentTimeMillis() - DAY;
        sentTimes.values().forEach(times -> times.removeIf(sent -> sent < dayAgo));
        sentTimes.values().removeIf(ArrayDeque::isEmpty);
    }

    private static long countSince(ArrayDeque<Long> times, long start) {
        return times.stream().filter(sent -> sent >= start).count();
    }
}
