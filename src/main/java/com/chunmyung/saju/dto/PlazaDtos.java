package com.chunmyung.saju.dto;

import com.chunmyung.saju.entity.PlazaWishEntity;
import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** 연등광장에서 주고받는 모양. 작성자 식별자나 접속 열쇠는 응답 어디에도 담지 않는다 */
public class PlazaDtos {

    private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("yyyy. MM. dd.");

    public record Wish(long id, String category, String author, String text, int cheers, String date,
                       boolean fulfilled, String fulfillmentStory, int congratsCount) {
        public static Wish of(PlazaWishEntity w) {
            return new Wish(w.getId(), w.getCategory(), w.getAuthor(), w.getText(), w.getCheers(), day(w.getCreatedAt()),
                    w.getFulfilledAt() != null, w.getFulfillmentStory(), w.getCongratsCount());
        }
    }

    /** 이루어진 소식. 소원 하나에 하나뿐이라 번호(id)는 소원 번호와 같다 */
    public record Fulfillment(long id, long wishId, String category, String author, String wishText,
                              String fulfillmentStory, int congratsCount, String date) {
        public static Fulfillment of(PlazaWishEntity w) {
            return new Fulfillment(w.getId(), w.getId(), w.getCategory(), w.getAuthor(), w.getText(),
                    w.getFulfillmentStory(), w.getCongratsCount(), day(w.getFulfilledAt()));
        }
    }

    /** 광장에 보여줄 목록. version은 내용이 바뀔 때마다 달라진다 */
    public record Board(String version, List<Wish> wishes, List<Fulfillment> fulfillments) {
    }

    /** 화면이 알리는 내 모습. key는 그 화면만 아는 열쇠, clock은 그 화면의 시계(천분의 1초), since는 마지막으로 받은 말의 시각 */
    public record Step(String key, String name, String look, Double x, Double z, Double turn, String act, Double phase,
                       Integer hops, Long clock, String greetTo, Integer greetNo, Long since) {
    }

    /** 다른 사람에게 보이는 모습. id는 서버가 지은 번호이고, 인사하는 동안에만 greetTo가 있다 */
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record Person(String id, String name, String look, double x, double z, double turn, String act, double phase,
                         int hops, long clock, String greetTo, Integer greetNo) {
    }

    /** 한 줄 대화. at은 말한 시각이자 번호다 */
    public record Talk(long at, String id, String name, String text) {
    }

    /** 내 모습을 알린 화면에 주는 답. people에는 내가 없고, talk에는 since 뒤에 나온 말만 있다 */
    public record Crowd(String me, String name, List<Person> people, int onlineCount, List<Talk> talk,
                        long serverTimeMs, int nextMs) {
    }

    private static String day(LocalDateTime time) {
        return time.format(DAY);
    }
}
