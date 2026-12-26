package com.chunmyung.saju.service;

import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.security.RateLimiter;
import com.chunmyung.saju.service.PlazaService.Sender;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** 광장에 드나들기, 이름, 한 줄 대화 */
class PlazaCrowdServiceTest {

    private long now = 1_800_000_000_000L;
    private final PlazaCrowdService plaza = new PlazaCrowdService(new RateLimiter(), () -> now);

    private static String key(String who) {
        return (who + "-0123456789abcdef").substring(0, 17);
    }

    private static Step step(String who, String name, double x, long since) {
        return new Step(key(who), name, "robe1", x, 10.0, 1.5, "walk", 0.0, 0, 1000L, null, null, since);
    }

    private Crowd enter(String who, String name) {
        return plaza.step(step(who, name, 0, 0), who);
    }

    private Crowd say(String who, String name, String text) {
        return plaza.talk(step(who, name, 0, 0), text, new Sender(who, who));
    }

    private static List<String> names(Crowd crowd) {
        return crowd.people().stream().map(Person::name).toList();
    }

    private static List<String> lines(Crowd crowd) {
        return crowd.talk().stream().map(Talk::text).toList();
    }

    @Test
    void peopleSeeEachOtherButNotThemselves() {
        assertEquals(List.of(), enter("a", "달빛 여우").people());
        Crowd b = enter("b", "솔숲 두루미");
        assertEquals(List.of("달빛 여우"), names(b));
        assertEquals(2, b.onlineCount());
        plaza.step(step("a", "달빛 여우", 7.5, 0), "a");
        assertEquals(7.5, enter("b", "솔숲 두루미").people().getFirst().x());
    }

    @Test
    void strangeNumbersAndWordsAreReplaced() {
        plaza.step(new Step(key("a"), null, "<b>", 999.0, null, Double.NaN, "FLY!", -3.0, null, null, "누구 게요", 1, null), "a");
        Person a = enter("b", "나").people().getFirst();
        assertEquals("도반", a.name());
        assertEquals("me", a.look());
        assertEquals(46, a.x());
        assertEquals(17, a.z());
        assertEquals(Math.PI, a.turn());
        assertEquals("idle", a.act());
        assertEquals(0, a.phase());
        assertNull(a.greetTo());
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "short", "0123456789abcde", "0123456789abcdef!", "열쇠열쇠열쇠열쇠열쇠열쇠열쇠열쇠"})
    void badKeysAreRejected(String bad) {
        assertThrows(IllegalArgumentException.class, () -> plaza.step(new Step(bad, "나", null, null, null, null, null, null, null, null, null, null, null), "a"));
    }

    @Test
    void publicIdCannotActAsThatPerson() {
        String id = enter("a", "달빛 여우").me();
        assertNotEquals(key("a"), id);
        assertThrows(IllegalArgumentException.class, () -> plaza.step(new Step(id, "가짜", null, 0.0, 0.0, 0.0, null, null, null, null, null, null, 0L), "x"));
        plaza.leave(id);
        assertEquals(List.of("달빛 여우"), names(enter("b", "나")));
    }

    @Test
    void sameKeyKeepsItsIdAndItsNameWhenComingBack() {
        String id = enter("a", "달빛 여우").me();
        plaza.leave(key("a"));
        Crowd again = enter("a", "달빛 여우");
        assertEquals(id, again.me());
        assertEquals("달빛 여우", again.name());
    }

    @Test
    void sameNamesGetNumbers() {
        assertEquals("달빛 여우", enter("a", "달빛 여우").name());
        assertEquals("달빛 여우 2", enter("b", "달빛 여우").name());
        assertEquals("달빛여우 3", enter("c", "달빛여우").name());
        assertEquals("달빛 여우 2", enter("b", "달빛 여우").name(), "이름을 바꾸지 않았으면 받은 이름을 지킨다");
        plaza.leave(key("a"));
        assertEquals("달빛 여우 2", enter("b", "달빛 여우").name());
        assertEquals("🌙", enter("d", "🌙").name());
        assertEquals("🌕", enter("e", "🌕").name());
    }

    @ParameterizedTest
    @ValueSource(strings = {"관리자", "월등재 운영자", "운 영 자", "Admin", "ＡＤＭＩＮ", "월등재", "https://a.com", "시발"})
    void misleadingOrAbusiveNamesAreRejected(String name) {
        assertThrows(IllegalArgumentException.class, () -> enter("a", name));
        assertEquals(1, enter("b", "김운영").onlineCount(), "거절당한 사람은 광장에 없다");
        assertThrows(IllegalArgumentException.class, () -> enter("b", name));
        assertEquals("김운영", enter("b", "김운영").name());
    }

    @Test
    void unseenLettersAndPiledMarksAreRemoved() {
        assertEquals("달 빛", enter("a", "  달\u200B\n\u202E빛\u3164 ").name());
        assertEquals("도반", enter("b", "\u3164\u2800").name());
        assertEquals("a\u0301\u0302", enter("c", "a" + "\u0301\u0302\u0303\u0304\u0305".repeat(2)).name());
        assertEquals("가나다라마바사아자차카타파하", enter("d", "가나다라마바사아자차카타파하🌙").name(), "이모지를 반으로 자르지 않는다");
        assertEquals(List.of("👨‍👩‍👧 안녕하세요"), lines(say("e", "나", "👨‍👩‍👧\n 안녕하세요")));
    }

    @Test
    void talkIsDeliveredOnceAndKeptForTenMinutes() {
        enter("b", "나");
        Crowd mine = say("a", "달빛 여우", "안녕하세요");
        assertEquals(List.of("안녕하세요"), lines(mine));
        Talk line = plaza.step(step("b", "나", 0, 0), "b").talk().getFirst();
        assertEquals("달빛 여우", line.name());
        assertEquals(mine.me(), line.id());
        assertEquals(List.of(), lines(plaza.step(step("b", "나", 0, line.at()), "b")));

        plaza.leave(key("a"));
        now += 9 * 60_000;
        assertEquals(List.of("안녕하세요"), lines(enter("c", "늦게 온 사람")), "먼저 나간 사람의 말도 남는다");
        now += 61_000;
        assertEquals(List.of(), lines(enter("c", "늦게 온 사람")));
    }

    @Test
    void onlyLastFiftyLinesAreKeptAndEveryLineHasItsOwnTime() {
        for (int k = 0; k < 60; k++) {
            say("p" + k % 20, "사람" + k % 20, "말 " + k);
            now += k % 20 == 19 ? 1000 : 0;
        }
        List<Talk> all = enter("z", "나").talk();
        assertEquals(50, all.size());
        assertEquals("말 10", all.getFirst().text());
        assertEquals(50, all.stream().map(Talk::at).distinct().count());
    }

    @Test
    void rapidOrUnfitTalkIsRejected() {
        say("a", "나", "첫 마디");
        assertEquals(429, assertThrows(ResponseStatusException.class, () -> say("a", "나", "둘째 마디")).getStatusCode().value());
        now += 1000;
        say("a", "나", "둘째 마디");
        now += 1000;
        for (String bad : new String[]{null, "", " \n ", "가".repeat(61), "카톡 아이디 abc", "시발"}) {
            assertThrows(IllegalArgumentException.class, () -> say("a", "나", bad));
        }
        assertEquals(List.of("첫 마디", "둘째 마디"), lines(enter("b", "너")));
    }

    @Test
    void oneAddressCannotFillThePlaza() {
        for (int k = 0; k < PlazaCrowdService.MAX_PER_ADDRESS; k++) {
            plaza.step(step("f" + k, "가짜" + k, 0, 0), "한 곳");
        }
        assertEquals(503, assertThrows(ResponseStatusException.class, () -> plaza.step(step("g", "가짜", 0, 0), "한 곳")).getStatusCode().value());
        assertEquals(PlazaCrowdService.MAX_PER_ADDRESS + 1, enter("a", "진짜 손님").onlineCount());
        plaza.step(step("f0", "가짜0", 3, 0), "한 곳"); // 이미 들어온 사람은 그대로 움직인다
    }

    @Test
    void fullPlazaRefusesNewcomersOnly() {
        for (int k = 0; k < PlazaCrowdService.MAX_PEOPLE; k++) {
            enter("p" + k, "사람" + k);
        }
        assertEquals(503, assertThrows(ResponseStatusException.class, () -> enter("late", "늦은 손님")).getStatusCode().value());
        assertEquals(PlazaCrowdService.MAX_PEOPLE, enter("p3", "사람3").onlineCount());
        plaza.leave(key("p5"));
        enter("late", "늦은 손님");
    }

    @Test
    void silentPeopleDisappear() {
        enter("a", "달빛 여우");
        now += 15_000;
        assertEquals(2, enter("b", "나").onlineCount());
        now += 1;
        assertEquals(1, enter("b", "나").onlineCount());
    }

    @Test
    void moreCrowdedMeansSlowerUpdates() {
        int last = 0, alone = enter("a", "나").nextMs();
        for (int k = 0; k < 40; k++) {
            int next = enter("p" + k, "사람" + k).nextMs();
            assertTrue(next >= last);
            last = next;
        }
        assertTrue(alone > 1000 && last > 1000);
    }
}
