package com.chunmyung.saju.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.time.Duration;
import java.util.HexFormat;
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
    private static final Pattern IPV6_PATTERN = Pattern.compile("[0-9a-fA-F:][0-9a-fA-F.]*:[0-9a-fA-F:.]*");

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

    /**
     * 쿠키가 없으면 새로 발급하고, 있으면 기한을 다시 1년으로 늘린다.
     * 기록도 1년 동안 두므로, 남아 있는 기록은 언제든 본인이 찾아서 지울 수 있다.
     */
    public String findOrIssue(HttpServletRequest request, HttpServletResponse response) {
        String existing = find(request);
        String visitor = existing != null ? existing : UUID.randomUUID().toString();
        setCookie(request, response, visitor, Duration.ofDays(365));
        request.setAttribute(REQUEST_ATTRIBUTE, visitor);
        return visitor;
    }

    /** 기록을 모두 지운 뒤에는 이 브라우저를 알아볼 값도 남기지 않는다 */
    public void forget(HttpServletRequest request, HttpServletResponse response) {
        setCookie(request, response, "", Duration.ZERO);
    }

    /**
     * 접속한 곳의 인터넷 주소. 도배를 막는 데만 쓰고 저장하지 않는다.
     * 배포 서버 앞의 Cloudflare가 적어 주는 값을 믿고, X-Forwarded-For는 보내는 사람이 지어낼 수 있어 쓰지 않는다.
     * IPv6는 한 사람이 뒷자리를 수없이 바꿀 수 있어, 한 집에 하나씩 주어지는 앞 64비트만 본다.
     */
    public static String addressOf(HttpServletRequest request) {
        String visitorAddress = request.getHeader("CF-Connecting-IP");
        String address = visitorAddress != null ? visitorAddress : request.getRemoteAddr();
        if (!IPV6_PATTERN.matcher(address).matches()) {
            return address;
        }
        try {
            byte[] bytes = InetAddress.getByName(address).getAddress(); // 쌍점이 든 주소는 이름을 찾으러 나가지 않는다
            return bytes.length == 16 ? HexFormat.of().formatHex(bytes, 0, 8) : address;
        } catch (UnknownHostException e) {
            return address;
        }
    }

    private static void setCookie(HttpServletRequest request, HttpServletResponse response, String value, Duration maxAge) {
        boolean https = request.isSecure() || "https".equalsIgnoreCase(request.getHeader("X-Forwarded-Proto"));
        ResponseCookie cookie = ResponseCookie.from(COOKIE_NAME, value)
                .httpOnly(true)
                .secure(https)
                .sameSite("Lax")
                .path("/")
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
