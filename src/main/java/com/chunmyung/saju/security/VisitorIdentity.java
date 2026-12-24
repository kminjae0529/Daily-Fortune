package com.chunmyung.saju.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * 로그인 없이 이용하는 방문자를 구분하는 익명 식별자.
 * 추측할 수 없는 UUID를 HttpOnly 쿠키로 발급하며, 본인 기록 조회와 본인 소원 삭제 권한 확인에 사용한다.
 */
@Component
public class VisitorIdentity {

    public static final String COOKIE_NAME = "wdj_visitor";
    private static final String REQUEST_ATTRIBUTE = VisitorIdentity.class.getName();
    private static final Pattern UUID_PATTERN =
            Pattern.compile("^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$");

    /** 쿠키가 없으면 null (조회 전용 요청용) */
    public String find(HttpServletRequest request) {
        if (request.getAttribute(REQUEST_ATTRIBUTE) instanceof String issued) {
            return issued;
        }
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if (COOKIE_NAME.equals(cookie.getName()) && UUID_PATTERN.matcher(cookie.getValue()).matches()) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }

    /** 쿠키가 없으면 새로 발급 */
    public String findOrIssue(HttpServletRequest request, HttpServletResponse response) {
        String existing = find(request);
        if (existing != null) {
            return existing;
        }
        String issued = UUID.randomUUID().toString();
        boolean https = request.isSecure() || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto"));
        ResponseCookie cookie = ResponseCookie.from(COOKIE_NAME, issued)
                .httpOnly(true)
                .secure(https)
                .sameSite("Lax")
                .path("/")
                .maxAge(Duration.ofDays(365))
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
        request.setAttribute(REQUEST_ATTRIBUTE, issued);
        return issued;
    }
}
