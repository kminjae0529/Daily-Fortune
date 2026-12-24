package com.chunmyung.saju.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.web.servlet.HandlerInterceptor;

import java.nio.charset.StandardCharsets;

/** 아직 실제 서비스(문자 발송·PG 결제)와 연결되지 않은 API를 설정으로 닫아 두는 인터셉터 */
public class FeatureGateInterceptor implements HandlerInterceptor {

    private final boolean enabled;

    public FeatureGateInterceptor(boolean enabled) {
        this.enabled = enabled;
    }

    @Override
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) throws Exception {
        if (enabled) {
            return true;
        }
        response.setStatus(HttpServletResponse.SC_SERVICE_UNAVAILABLE);
        response.setContentType("application/json");
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"success\":false,\"message\":\"현재 준비 중인 기능입니다.\",\"data\":null}");
        return false;
    }
}
