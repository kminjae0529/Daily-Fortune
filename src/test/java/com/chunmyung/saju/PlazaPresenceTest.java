package com.chunmyung.saju;

import com.chunmyung.saju.security.VisitorIdentity;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class PlazaPresenceTest {

    @Autowired
    MockMvc mvc;

    private static Cookie visitor() {
        return new Cookie(VisitorIdentity.COOKIE_NAME, UUID.randomUUID().toString());
    }

    @Test
    void twoUsersSyncPresenceChatGreetAndLeave() throws Exception {
        String idA = "plaza-test-a-" + UUID.randomUUID();
        String idB = "plaza-test-b-" + UUID.randomUUID();
        Cookie cookieA = visitor();
        Cookie cookieB = visitor();

        try {
            // A enters with out-of-bounds coordinates and unknown look -> clamped & defaulted
            mvc.perform(post("/api/plaza/presence")
                            .cookie(cookieA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"clientId":"%s","name":"달빛나그네","look":"invalid-look",
                                     "x":999,"y":50,"z":-999,"rotationY":1.5,"moving":true,"speed":4.2}
                                    """.formatted(idA)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.success").value(true))
                    .andExpect(jsonPath("$.data.me.clientId").value(idA))
                    .andExpect(jsonPath("$.data.me.look").value("me"))
                    .andExpect(jsonPath("$.data.me.x").value(46.0))
                    .andExpect(jsonPath("$.data.me.z").value(-76.0))
                    .andExpect(jsonPath("$.data.onlineCount", greaterThanOrEqualTo(1)));

            // B enters and sees both A and B
            mvc.perform(post("/api/plaza/presence")
                            .cookie(cookieB)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"clientId":"%s","name":"소원도반","look":"seoyeon",
                                     "x":2.5,"y":0.0,"z":14.0,"rotationY":3.14,"praying":true,"bowPhase":0.5}
                                    """.formatted(idB)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.players[*].clientId", hasItems(idA, idB)))
                    .andExpect(jsonPath("$.data.onlineCount", greaterThanOrEqualTo(2)));

            // B sends a speech-bubble chat message
            mvc.perform(post("/api/plaza/chat")
                            .cookie(cookieB)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"clientId":"%s","name":"소원도반","look":"seoyeon","text":"안녕하세요 좋은 밤이에요!"}
                                    """.formatted(idB)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.me.chatText").value("안녕하세요 좋은 밤이에요!"))
                    .andExpect(jsonPath("$.data.me.chatSeq").value(1));

            // Subsequent heartbeat for B preserves chatText and allows A to greet B
            mvc.perform(post("/api/plaza/presence")
                            .cookie(cookieB)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"clientId":"%s","name":"소원도반","look":"seoyeon",
                                     "x":2.8,"y":0.0,"z":13.5,"rotationY":3.14}
                                    """.formatted(idB)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.me.chatText").value("안녕하세요 좋은 밤이에요!"));

            mvc.perform(post("/api/plaza/presence")
                            .cookie(cookieA)
                            .contentType(MediaType.APPLICATION_JSON)
                            .content("""
                                    {"clientId":"%s","name":"달빛나그네","look":"jihun",
                                     "x":1.5,"y":0.0,"z":13.5,"rotationY":1.57,"greeting":true,
                                     "greetTargetId":"%s","greetSeq":1}
                                    """.formatted(idA, idB)))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.me.greetTargetId").value(idB))
                    .andExpect(jsonPath("$.data.me.greetSeq").value(1))
                    .andExpect(jsonPath("$.data.me.greetAtMs", greaterThan(0L)));

            // GET /api/plaza/state also lists both players and onlineCount
            mvc.perform(get("/api/plaza/state"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.players[*].clientId", hasItems(idA, idB)))
                    .andExpect(jsonPath("$.data.onlineCount", greaterThanOrEqualTo(2)));

            // A leaves via sendBeacon-compatible POST, B leaves via DELETE
            mvc.perform(post("/api/plaza/presence/" + idA + "/leave"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.removed").value(true));

            mvc.perform(delete("/api/plaza/presence/" + idB))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.removed").value(true));

            mvc.perform(get("/api/plaza/state"))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.data.players[*].clientId", not(hasItem(idA))))
                    .andExpect(jsonPath("$.data.players[*].clientId", not(hasItem(idB))));
        } finally {
            mvc.perform(delete("/api/plaza/presence/" + idA));
            mvc.perform(delete("/api/plaza/presence/" + idB));
        }
    }

    @Test
    void unsafeNameAndChatAreBlockedByPublicTextFilter() throws Exception {
        String id = "plaza-filter-" + UUID.randomUUID();
        Cookie cookie = visitor();

        mvc.perform(post("/api/plaza/presence")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientId":"%s","name":"https://spam.example.com","x":0,"y":0,"z":17}
                                """.formatted(id)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        mvc.perform(post("/api/plaza/chat")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientId":"%s","name":"달빛도반","text":"카톡 아이디 abc123 문의"}
                                """.formatted(id)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));

        mvc.perform(post("/api/plaza/chat")
                        .cookie(cookie)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"clientId":"%s","name":"달빛도반","text":"   "}
                                """.formatted(id)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false));
    }
}
