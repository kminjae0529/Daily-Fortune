package com.chunmyung.saju;

import com.chunmyung.saju.security.VisitorIdentity;
import com.chunmyung.saju.service.PlazaService;
import com.chunmyung.saju.service.VisitorRecordService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.config.AutowireCapableBeanFactory;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/** 저장하는 값 확인, 광장 도배 막기, 기록 지우기 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class VisitorRecordTest {

    private static final String SAJU = "/api/saju/save";
    private static final String FORTUNE = "/api/fortune/save";
    private static final String COMPATIBILITY = "/api/compatibility/save";
    private static final String TAROT = "/api/tarot/save";

    @Autowired
    MockMvc mvc;

    @Autowired
    JdbcTemplate jdbc;

    @Autowired
    VisitorRecordService records;

    @Autowired
    AutowireCapableBeanFactory beans;

    private final String visitor = UUID.randomUUID().toString();
    private final String address = visitor; // 시험마다 다른 곳에서 접속한 것으로 친다

    private ResultActions send(String path, String json) throws Exception {
        return sendAs(visitor, path, json);
    }

    private ResultActions sendAs(String who, String path, String json) throws Exception {
        return mvc.perform(post(path).cookie(new Cookie(VisitorIdentity.COOKIE_NAME, who)).header("CF-Connecting-IP", address)
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String person(String name) {
        return "\"name\":\"" + name + "\",\"gender\":\"M\",\"birthYear\":1996,\"birthMonth\":5,\"birthDay\":15";
    }

    private static String body(String path, String name) {
        return switch (path) {
            case SAJU -> "{" + person(name) + """
                    ,"isTimeUnknown":true,"yearCheongan":"병","yearJiji":"자","monthCheongan":"계","monthJiji":"사",
                    "dayCheongan":"임","dayJiji":"자","dayMaster":"임","iljuName":"임자","zodiacAnimal":"쥐",
                    "woodRatio":10,"fireRatio":30,"earthRatio":20,"metalRatio":0,"waterRatio":40,
                    "sinsals":[{"pillarType":"GENERAL","sinsalName":"도화살","sinsalType":"NEUTRAL","description":"매력"}]}""";
            case FORTUNE -> "{" + person(name) + """
                    ,"todayGapja":"임신","totalScore":79,"wealthScore":74,"loveScore":78,"careerScore":82,"healthScore":84,
                    "luckyColor":"다홍","luckyNumber":"8, 5","luckyDirection":"남쪽","overallAdvice":"좋은 날"}""";
            case COMPATIBILITY -> """
                    {"user1Name":"%s","user1Gender":"M","user1BirthYear":1996,"user1BirthMonth":5,"user1BirthDay":15,
                     "user2Name":"%s의 짝","user2Gender":"F","user2BirthYear":1997,"user2BirthMonth":8,"user2BirthDay":20,
                     "score":88,"grade":"천생연분","cheonganHarmony":"","jijiHarmony":"","relationshipAdvice":"서로 아껴 주세요"}""".formatted(name, name);
            default -> """
                    {"cardNumber":3,"cardNameKr":"여황제","cardNameEn":"The Empress","isReversed":false,"keyword":"풍요",
                     "interpretation":"풍요로운 때입니다","advice":"나누세요"}""";
        };
    }

    /** 빠지거나 넘치는 값은 서버 오류(500)가 아니라, 무엇이 잘못됐는지 알려 주는 400이어야 한다 */
    @ParameterizedTest
    @CsvSource({
            SAJU + ", yearCheongan", SAJU + ", dayMaster", SAJU + ", iljuName", SAJU + ", fireRatio", SAJU + ", sinsalName", SAJU + ", name",
            FORTUNE + ", totalScore", FORTUNE + ", todayGapja", FORTUNE + ", overallAdvice", FORTUNE + ", gender",
            COMPATIBILITY + ", score", COMPATIBILITY + ", grade", COMPATIBILITY + ", user2Name", COMPATIBILITY + ", relationshipAdvice",
            TAROT + ", cardNumber", TAROT + ", cardNameKr", TAROT + ", keyword", TAROT + ", interpretation",
    })
    void missingOrOversizedValuesAreExplained(String path, String field) throws Exception {
        String ok = body(path, "홍길동");
        send(path, ok).andExpect(status().isOk());

        String value = "(\"" + field + "\":)(\"[^\"]*\"|[0-9.]+)";
        for (String wrong : List.of("null", "\"" + "가".repeat(5001) + "\"")) {
            send(path, ok.replaceFirst(value, "$1" + wrong)).andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.success").value(false)).andExpect(jsonPath("$.message", not(emptyOrNullString())));
        }
    }

    @Test
    void brokenOrHugeJsonIsBadRequest() throws Exception {
        send(SAJU, "{\"name\":").andExpect(status().isBadRequest()).andExpect(jsonPath("$.success").value(false));
        send(TAROT, "{\"keyword\":\"" + "a".repeat(300_000) + "\"}").andExpect(status().isBadRequest());
    }

    @Test
    void wishesInQuickSuccessionAreLimitedPerVisitor() throws Exception {
        for (int i = 1; i <= 5; i++) {
            send("/api/plaza/wishes", "{\"text\":\"소원 " + i + "\"}").andExpect(status().isOk());
        }
        send("/api/plaza/wishes", "{\"text\":\"소원 6\"}").andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message", containsString("잠시 쉬었다가")));
        sendAs(UUID.randomUUID().toString(), "/api/plaza/wishes", "{\"text\":\"옆 사람의 소원\"}").andExpect(status().isOk());
    }

    @Test
    void repeatedOrAbusiveWishesAreRejected() throws Exception {
        send("/api/plaza/wishes", "{\"text\":\"건강하게 해주세요\"}").andExpect(status().isOk());
        send("/api/plaza/wishes", "{\"text\":\" 건강하게 해주세요 \"}").andExpect(status().isBadRequest());
        send("/api/plaza/wishes", "{\"text\":\"www.casino.com\"}").andExpect(status().isBadRequest());
        send("/api/plaza/wishes", "{\"text\":\"합격\",\"author\":\"casino.com\"}").andExpect(status().isBadRequest());
        send("/api/plaza/wishes", "{\"text\":\"   \"}").andExpect(status().isBadRequest());
    }

    @Test
    void wishesSurviveRestart() throws Exception {
        send("/api/plaza/wishes", "{\"id\":1800000000000777,\"text\":\"다시 켜도 남아 있기를\"}").andExpect(status().isOk());
        mvc.perform(post("/api/plaza/wishes/1800000000000777/cheer").cookie(new Cookie(VisitorIdentity.COOKIE_NAME, visitor)));

        PlazaService restarted = beans.createBean(PlazaService.class);
        assertTrue(restarted.board().wishes().stream()
                .anyMatch(w -> w.id() == 1800000000000777L && w.cheers() == 2 && w.text().equals("다시 켜도 남아 있기를")));
        assertEquals(1, restarted.board().wishes().stream().filter(w -> w.id() == 101).count(), "예시 소원을 또 걸지 않는다");
    }

    @Test
    void visitorCanEraseOneRecordOrEverything() throws Exception {
        String neighbor = UUID.randomUUID().toString();
        String name = "지울사람" + visitor.substring(0, 6);
        for (String path : List.of(SAJU, SAJU, FORTUNE, COMPATIBILITY, TAROT)) {
            send(path, body(path, name)).andExpect(status().isOk());
        }
        sendAs(neighbor, SAJU, body(SAJU, name)).andExpect(status().isOk());
        send("/api/ai/chat", "{\"message\":\"재물운이 궁금해요\"}").andExpect(status().isOk());
        send("/api/plaza/wishes", "{\"id\":1800000000000888,\"text\":\"곧 지울 소원\"}").andExpect(status().isOk());
        send("/api/plaza/wishes/102/cheer", "").andExpect(status().isOk());

        List<Integer> ids = jdbc.queryForList("SELECT id FROM saju_records WHERE owner_key = ?", Integer.class, visitor);
        assertEquals(2, ids.size());
        Cookie me = new Cookie(VisitorIdentity.COOKIE_NAME, visitor);
        mvc.perform(delete("/api/history/saju/" + ids.get(0)).cookie(new Cookie(VisitorIdentity.COOKIE_NAME, neighbor)))
                .andExpect(jsonPath("$.data").value(false));
        mvc.perform(delete("/api/history/saju/" + ids.get(0)).cookie(me)).andExpect(jsonPath("$.data").value(true));
        assertEquals(1, count("saju_records", visitor));
        assertEquals(1, count("daily_fortunes", visitor), "같은 사람의 다른 사주 기록이 남아 있으면 운세는 둔다");
        mvc.perform(delete("/api/history/saju/" + ids.get(1)).cookie(me)).andExpect(jsonPath("$.data").value(true));
        assertEquals(0, count("daily_fortunes", visitor) + count("compatibility_records", visitor));

        send(SAJU, body(SAJU, name));
        mvc.perform(delete("/api/history").cookie(me)).andExpect(status().isOk())
                .andExpect(cookie().maxAge(VisitorIdentity.COOKIE_NAME, 0));
        for (String table : List.of("saju_records", "daily_fortunes", "compatibility_records", "tarot_readings", "ai_chat_logs", "plaza_wishes")) {
            assertEquals(0, count(table, visitor), table);
        }
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM plaza_reactions WHERE visitor_key = ?", Integer.class, visitor));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE name = ?", Integer.class, name + "의 짝"));
        assertEquals(1, count("saju_records", neighbor), "이름과 생일이 같은 다른 사람의 기록은 그대로다");
        mvc.perform(get("/api/plaza/state")).andExpect(content().string(not(containsString("곧 지울 소원"))));
    }

    @Test
    void recordsOlderThanOneYearAreErased() throws Exception {
        send(SAJU, body(SAJU, "오래된사람"));
        send("/api/plaza/wishes", "{\"text\":\"작년 소원\"}").andExpect(status().isOk());
        String neighbor = UUID.randomUUID().toString();
        sendAs(neighbor, SAJU, body(SAJU, "새로운사람"));
        for (String table : List.of("saju_records", "plaza_wishes")) {
            jdbc.update("UPDATE " + table + " SET created_at = TIMESTAMPADD(DAY, -367, created_at) WHERE owner_key = ?", visitor);
        }

        records.eraseExpired();

        assertEquals(0, count("saju_records", visitor) + count("plaza_wishes", visitor));
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE name = '오래된사람'", Integer.class));
        assertEquals(1, count("saju_records", neighbor));
        mvc.perform(get("/api/plaza/wishes")).andExpect(jsonPath("$.data.total", greaterThanOrEqualTo(12)));
    }

    /** 파일 내용이 바뀌면 주소도 바뀌어야, 브라우저가 간직한 옛 파일을 쓰지 않는다 */
    @Test
    void pagesPointToVersionedFiles() throws Exception {
        for (String page : List.of("/index.html", "/privacy.html")) {
            mvc.perform(get(page)).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-cache"))
                    .andExpect(content().string(matchesPattern("(?s).*css/style\\.css\\?v=[0-9a-f]{10}\".*")));
        }
    }

    /** 배포가 바뀌는 사이에 엇갈려 받은 파일이 브라우저에 1년 동안 남으면, 새로 고쳐도 예전 화면이 나온다 */
    @Test
    void onlyFilesOfThisVersionAreKept() throws Exception {
        String version = mvc.perform(head("/index.html")).andReturn().getResponse().getHeader("ETag").replaceAll("W/|\"", "");
        for (String file : List.of("/js/app.js", "/js/engine/wish_plaza.js", "/css/style.css")) {
            mvc.perform(get(file).param("v", version)).andExpect(header().string("Cache-Control", containsString("immutable")));
            for (String other : List.of(file + "?v=0123456789", file)) {
                mvc.perform(get(other)).andExpect(status().isOk()).andExpect(header().string("Cache-Control", "no-store"))
                        .andExpect(result -> assertTrue(result.getResponse().getContentAsByteArray().length > 1000));
            }
        }
    }

    /** 카드를 뒤집는 순간 그림이 떠야 하므로, 한 번 받은 카드 그림은 일주일 동안 다시 받지 않게 한다 */
    @Test
    void tarotPicturesAreKeptForAWeek() throws Exception {
        for (String file : List.of("/tarot/00.webp", "/tarot/21.webp", "/tarot/back.svg")) {
            mvc.perform(get(file)).andExpect(status().isOk())
                    .andExpect(content().contentType(file.endsWith("svg") ? "image/svg+xml" : "image/webp"))
                    .andExpect(header().string("Cache-Control", containsString("max-age=604800")));
        }
    }

    private int count(String table, String owner) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM " + table + " WHERE owner_key = ?", Integer.class, owner);
    }
}
