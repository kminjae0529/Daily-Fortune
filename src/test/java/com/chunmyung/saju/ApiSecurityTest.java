package com.chunmyung.saju;

import com.chunmyung.saju.entity.UserEntity;
import com.chunmyung.saju.repository.UserRepository;
import com.chunmyung.saju.security.VisitorIdentity;
import jakarta.servlet.http.Cookie;
import org.hamcrest.Matcher;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("demo")
class ApiSecurityTest {

    @Autowired
    MockMvc mvc;

    @Autowired
    UserRepository users;

    private static final Matcher<String> ASKS_NOTHING =
            not(anyOf(containsString("500원"), containsString("결제"), containsString("로그인 후")));

    private final Cookie alice = visitor();
    private final Cookie bob = visitor();

    private static Cookie visitor() {
        return new Cookie(VisitorIdentity.COOKIE_NAME, UUID.randomUUID().toString());
    }

    private ResultActions send(MockHttpServletRequestBuilder request, Cookie who, String json) throws Exception {
        return mvc.perform(request.cookie(who).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private static String saju(String name, int month, int day) {
        return """
                {"name":"%s","gender":"M","birthYear":1996,"birthMonth":%d,"birthDay":%d,"birthHour":12,"birthMinute":30,
                 "isTimeUnknown":false,"yearCheongan":"병","yearJiji":"자","monthCheongan":"계","monthJiji":"사",
                 "dayCheongan":"임","dayJiji":"자","timeCheongan":"병","timeJiji":"오","dayMaster":"임",
                 "iljuName":"임자","zodiacAnimal":"스무 글자를 넘는 아주아주 긴 수호동물 이름입니다"}""".formatted(name, month, day);
    }

    @ParameterizedTest
    @ValueSource(strings = {"/api/auth/me", "/api/admin/accounts"})
    void unfinishedFeaturesAreClosed(String path) throws Exception {
        mvc.perform(get(path)).andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.success").value(false));
    }

    @Test
    void sajuHistoryShowsOnlyOwnRecords() throws Exception {
        send(post("/api/saju/save"), alice, saju("Kim; Select", 5, 15)).andExpect(status().isOk());

        mvc.perform(get("/api/history/recent").cookie(alice)).andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(jsonPath("$.data[0].time_jiji").value("오"));
        mvc.perform(get("/api/history/recent").cookie(bob)).andExpect(jsonPath("$.data", hasSize(0)));
        mvc.perform(get("/api/history/recent?limit=-1").cookie(alice)).andExpect(status().isOk());
        mvc.perform(get("/api/history/recent")).andExpect(jsonPath("$.data", hasSize(0)));
    }

    @Test
    void newVisitorReceivesHttpOnlyCookie() throws Exception {
        mvc.perform(post("/api/saju/save").contentType(MediaType.APPLICATION_JSON).content(saju("첫방문", 5, 15)))
                .andExpect(cookie().exists(VisitorIdentity.COOKIE_NAME))
                .andExpect(cookie().httpOnly(VisitorIdentity.COOKIE_NAME, true));
    }

    @Test
    void invalidBirthDateIsRejectedAsBadRequest() throws Exception {
        send(post("/api/saju/save"), alice, saju("홍길동", 2, 31)).andExpect(status().isBadRequest());
    }

    @Test
    void chatHistoryIsPrivate() throws Exception {
        send(post("/api/ai/chat"), alice, "{\"message\":\"요즘 힘들어요; 어떡하죠\"}").andExpect(status().isOk());
        mvc.perform(get("/api/ai/history").cookie(alice)).andExpect(jsonPath("$.data", hasSize(1)))
                .andExpect(content().string(not(containsString("ownerKey"))));
        mvc.perform(get("/api/ai/history").cookie(bob)).andExpect(jsonPath("$.data", hasSize(0)));
        send(post("/api/ai/chat"), alice, "{\"message\":\"  \"}").andExpect(status().isBadRequest());
        send(post("/api/ai/chat"), alice, "{\"message\":\"" + "가".repeat(501) + "\"}").andExpect(status().isBadRequest());
    }

    @Test
    void onlyAuthorCanDeleteOrFulfillWish() throws Exception {
        long id = 1_800_000_000_000_001L;
        send(post("/api/plaza/wishes"), alice, "{\"id\":" + id + ",\"text\":\"합격 <기원>\",\"author\":\"앨리스\"}")
                .andExpect(jsonPath("$.data.id").value(id)).andExpect(jsonPath("$.data.text").value("합격 <기원>"))
                .andExpect(content().string(not(containsString("ownerKey"))));
        // 이미 쓰인 번호나 예시 소원 번호로는 덮어쓸 수 없다
        send(post("/api/plaza/wishes"), bob, "{\"id\":" + id + ",\"text\":\"가로채기\"}").andExpect(jsonPath("$.data.id").value(not(id)));
        send(post("/api/plaza/wishes"), bob, "{\"id\":101,\"text\":\"또 가로채기\"}").andExpect(jsonPath("$.data.id").value(not(101)));

        String story = "{\"wishId\":" + id + ",\"fulfillmentStory\":\"붙었어요\"}";
        send(post("/api/plaza/fulfillments"), bob, story).andExpect(status().isForbidden());
        send(post("/api/plaza/fulfillments"), alice, story).andExpect(status().isOk());
        send(post("/api/plaza/fulfillments"), alice, story).andExpect(status().isBadRequest());

        mvc.perform(delete("/api/plaza/wishes/" + id).cookie(bob)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/plaza/wishes/101").cookie(bob)).andExpect(status().isForbidden());
        mvc.perform(delete("/api/plaza/wishes/" + id).cookie(alice)).andExpect(jsonPath("$.data.removed").value(true));
    }

    @Test
    void wishLengthAndCheersAreLimited() throws Exception {
        send(post("/api/plaza/wishes"), alice, "{\"text\":\"" + "a".repeat(201) + "\"}").andExpect(status().isBadRequest());
        mvc.perform(post("/api/plaza/wishes/103/cheer").cookie(alice)).andExpect(jsonPath("$.data.cheers").value(154));
        mvc.perform(post("/api/plaza/wishes/103/cheer").cookie(alice)).andExpect(jsonPath("$.data.cheers").value(154));
        mvc.perform(post("/api/plaza/wishes/103/cheer").cookie(bob)).andExpect(jsonPath("$.data.cheers").value(155));
    }

    @ParameterizedTest
    @CsvSource({
            "강아지 꿈 꿨어, 종합 해몽",
            "비행기 타는 꿈, 종합 해몽",
            "내용이 기억 안 나는 꿈 해몽해줘, 종합 해몽",
            "비 오는 꿈, 재원길몽",
            "강에서 수영하는 꿈, 재원길몽",
            "해가 뜨는 꿈, 제왕길몽",
            "이빨 빠지는 꿈 해몽해줘, 신중경고몽",
            "집에 불이 나는 꿈 해몽 해 주세요, 번창길몽",
            "큰 뱀이 나오는 꿈, 지혜·재물",
            "돼지꿈 꿨어, 대대길몽",
            "꿈을 이루고 싶은데 이직해도 될까요, 천직과 적성",
            "돈 많이 벌 수 있을까, 재물 그릇",
    })
    void questionIsMatchedToTheRightReading(String question, String expected) throws Exception {
        send(post("/api/ai/chat"), alice, "{\"message\":\"" + question + "\"}")
                .andExpect(jsonPath("$.data.reply").value(containsString(expected)));
    }

    /** 풀이가 모두 무료이고 로그인도 없으니, 도사가 돈이나 로그인을 요구해서는 안 된다 */
    @ParameterizedTest
    @CsvSource({
            "무료야?, 모두 무료",
            "유료인가요?, 모두 무료",
            "결제해야 볼 수 있나요?, 모두 무료",
            "로그인해야 하나요?, 로그인 없이",
            "제 대운이 궁금해요, 10년 대운",
    })
    void counselorNeverAsksForMoneyOrLogin(String question, String expected) throws Exception {
        send(post("/api/ai/chat"), alice, "{\"message\":\"" + question + "\"}")
                .andExpect(jsonPath("$.data.reply").value(allOf(containsString(expected), ASKS_NOTHING)))
                .andExpect(jsonPath("$.data.followUpTip").value(ASKS_NOTHING));
    }

    /** 같은 사람이 동시에 저장되어 두 줄이 생겨도, 그 뒤의 저장이 계속 실패해서는 안 된다. */
    @Test
    void savingStillWorksWhenTheSamePersonWasStoredTwice() throws Exception {
        for (int i = 0; i < 2; i++) {
            users.save(UserEntity.builder().name("겹친사람").gender("M").birthType("SOLAR")
                    .birthYear(1996).birthMonth(5).birthDay(15).isTimeUnknown(true).timeCorrectionApplied(true).build());
        }
        mvc.perform(post("/api/fortune/save").cookie(alice).contentType(MediaType.APPLICATION_JSON).content("""
                {"name":"겹친사람","gender":"M","birthYear":1996,"birthMonth":5,"birthDay":15,"todayGapja":"임신","totalScore":79,
                 "wealthScore":74,"loveScore":78,"careerScore":82,"healthScore":84,"luckyColor":"다홍","luckyNumber":"8, 5",
                 "luckyDirection":"남쪽","overallAdvice":"좋은 날"}
                """)).andExpect(status().isOk());
    }
}
