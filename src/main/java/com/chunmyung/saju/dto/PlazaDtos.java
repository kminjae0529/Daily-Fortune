package com.chunmyung.saju.dto;

import com.chunmyung.saju.entity.PlazaWishEntity;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/** 연등광장 응답 모양. 작성자 식별자는 어디에도 담지 않는다 */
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

    private static String day(LocalDateTime time) {
        return time.format(DAY);
    }
}
