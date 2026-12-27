package com.chunmyung.saju;

import com.chunmyung.saju.security.VisitorIdentity;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** 광장에 함께 있는 사람들: 화면과 서버가 주고받는 모양 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class PlazaPresenceTest {

    @Autowired
    MockMvc mvc;

    private final String keyA = UUID.randomUUID().toString();
    private final String keyB = UUID.randomUUID().toString();

    private ResultActions send(String path, String json) throws Exception {
        return mvc.perform(post("/api/plaza/" + path)
                .cookie(new Cookie(VisitorIdentity.COOKIE_NAME, UUID.randomUUID().toString()))
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String me(String key, String name, String more) {
        return """
                {"key":"%s","name":"%s","look":"robe2","x":2.5,"z":14,"turn":3.14,"act":"walk","clock":1200%s}
                """.formatted(key, name, more);
    }

    private ResultActions leave(String key) throws Exception {
        return mvc.perform(post("/api/plaza/leave").contentType("text/plain;charset=UTF-8").content(key));
    }

    @AfterEach
    void everyoneLeaves() throws Exception {
        leave(keyA);
        leave(keyB);
    }

    @Test
    void twoPeopleSeeGreetTalkAndLeave() throws Exception {
        String answer = send("presence", me(keyA, "달빛 나그네", ""))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.name").value("달빛 나그네"))
                .andExpect(jsonPath("$.data.people", hasSize(0)))
                .andExpect(jsonPath("$.data.onlineCount").value(1))
                .andExpect(jsonPath("$.data.nextMs", greaterThan(0)))
                .andReturn().getResponse().getContentAsString();
        String idA = answer.replaceAll(".*\"me\":\"([^\"]+)\".*", "$1");

        // B가 들어서며 A에게 인사한다. A의 모습은 보이지만 A의 열쇠는 어디에도 없다
        send("presence", me(keyB, "소원 도반", ",\"greetTo\":\"" + idA + "\",\"greetNo\":1"))
                .andExpect(jsonPath("$.data.people[0].id").value(idA))
                .andExpect(jsonPath("$.data.people[0].name").value("달빛 나그네"))
                .andExpect(jsonPath("$.data.people[0].x").value(2.5))
                .andExpect(jsonPath("$.data.people[0].clock").value(1200))
                .andExpect(jsonPath("$.data.people[0].greetTo").doesNotExist())
                .andExpect(content().string(not(containsString(keyA))));
        send("presence", me(keyA, "달빛 나그네", ""))
                .andExpect(jsonPath("$.data.people[0].greetTo").value(idA))
                .andExpect(jsonPath("$.data.people[0].greetNo").value(1));

        send("chat", "{\"text\":\" 안녕하세요, 좋은 밤이에요! \",\"me\":" + me(keyB, "소원 도반", "") + "}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.talk[0].text").value("안녕하세요, 좋은 밤이에요!"));
        send("presence", me(keyA, "달빛 나그네", ",\"since\":0"))
                .andExpect(jsonPath("$.data.talk[0].name").value("소원 도반"))
                .andExpect(jsonPath("$.data.talk[0].text").value("안녕하세요, 좋은 밤이에요!"));

        leave(idA).andExpect(status().isOk());
        send("presence", me(keyB, "소원 도반", "")).andExpect(jsonPath("$.data.onlineCount").value(2));
        leave(keyA).andExpect(status().isOk());
        send("presence", me(keyB, "소원 도반", "")).andExpect(jsonPath("$.data.onlineCount").value(1));
    }

    @Test
    void openScreensOfTheOldVersionAreAskedToReload() throws Exception {
        send("presence", "{\"clientId\":\"old-screen\",\"name\":\"도반 123\",\"x\":0,\"y\":0,\"z\":17,\"moving\":false}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("새로고침")));
        send("chat", "{\"clientId\":\"old-screen\",\"name\":\"도반 123\",\"text\":\"안녕하세요\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message", containsString("새로고침")));
    }

    @Test
    void unsafeNameAndTalkAreExplained() throws Exception {
        send("presence", me(keyA, "https://spam.example.com", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
        send("chat", "{\"text\":\"카톡 아이디 abc123 문의\",\"me\":" + me(keyA, "달빛 도반", "") + "}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void wishListIsNotResentWhilePeopleWalkAround() throws Exception {
        String tag = mvc.perform(get("/api/plaza/state")).andExpect(status().isOk())
                .andReturn().getResponse().getHeader(HttpHeaders.ETAG);
        send("presence", me(keyA, "달빛 나그네", ""));
        mvc.perform(get("/api/plaza/state").header(HttpHeaders.IF_NONE_MATCH, tag)).andExpect(status().isNotModified());
    }
}
