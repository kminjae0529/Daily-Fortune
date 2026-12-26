package com.chunmyung.saju.security;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.mock.web.MockHttpServletRequest;

import static org.junit.jupiter.api.Assertions.assertEquals;

class VisitorIdentityTest {

    /** IPv6는 뒷자리만 바꿔 다른 사람인 척할 수 없다 */
    @ParameterizedTest
    @CsvSource({
            "203.0.113.7, 203.0.113.7",
            "2001:db8:12:34:aaaa:bbbb:cccc:dddd, 20010db800120034",
            "2001:DB8:12:34::1, 20010db800120034",
            "::1, 0000000000000000",
            "::ffff:203.0.113.7, ::ffff:203.0.113.7",
            "아무 글, 아무 글",
            "abc:zz, abc:zz",
            "1:2:3, 1:2:3"
    })
    void addressIsGroupedByHome(String header, String expected) {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("CF-Connecting-IP", header);
        assertEquals(expected, VisitorIdentity.addressOf(request));
    }
}
