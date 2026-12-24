package com.chunmyung.saju.security;

import com.chunmyung.saju.security.RateLimiter.Limit;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class RateLimiterTest {

    private final RateLimiter limiter = new RateLimiter();

    @Test
    void stopsWhenEitherLimitIsFull() {
        Limit shared = new Limit("address", 3, 100);
        assertTrue(limiter.allow(new Limit("a", 2, 100), shared));
        assertTrue(limiter.allow(new Limit("a", 2, 100), shared));
        assertFalse(limiter.allow(new Limit("a", 2, 100), shared), "a의 10분 한도");
        // 막힌 요청은 함께 쓰는 주소의 몫을 줄이지 않는다
        assertTrue(limiter.allow(new Limit("b", 2, 100), shared));
        assertFalse(limiter.allow(new Limit("b", 2, 100), shared), "주소의 10분 한도");
    }

    @Test
    void dailyLimitIsSeparate() {
        assertTrue(limiter.allow(new Limit("a", 10, 1)));
        assertFalse(limiter.allow(new Limit("a", 10, 1)));
    }
}
