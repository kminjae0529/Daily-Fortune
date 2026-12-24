package com.chunmyung.saju;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

/** 로그인 기능을 다시 열었을 때도 지켜져야 하는 규칙 */
@SpringBootTest(properties = {
        "chunmyung.features.account-enabled=true",
        "spring.datasource.url=jdbc:h2:mem:account_test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE"
})
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class AccountTakeoverTest {

    @Autowired
    MockMvc mvc;

    private String call(String path, String json) throws Exception {
        return mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json))
                .andReturn().getResponse().getContentAsString();
    }

    @Test
    void verificationCodeNeverLeavesTheServer() throws Exception {
        call("/api/auth/signup", "{\"loginId\":\"victim1\",\"password\":\"secret99\",\"name\":\"회원\",\"phoneNumber\":\"010-1234-5678\"}");
        String last = "";
        for (int i = 0; i < 11; i++) {
            last = call("/api/auth/login", "{\"loginId\":\"victim1\",\"password\":\"wrong\"}");
            assertThat(last).doesNotContainPattern("\\b\\d{6}\\b").doesNotContain("demoSmsCode");
        }
        assertThat(last).contains("DORMANT_LOCKED");
        assertThat(call("/api/auth/sms/send", "{\"loginId\":\"victim1\",\"phoneNumber\":\"01012345678\"}"))
                .contains("\"success\":true").doesNotContainPattern("\\b\\d{6}\\b");
    }
}
