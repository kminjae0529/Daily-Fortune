package com.chunmyung.saju.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

/** 연등광장에 건 소원. 이루어진 소식(fulfillment)도 같은 줄에 적는다 */
@Entity
@Table(name = "plaza_wishes", indexes = @Index(name = "idx_plaza_wishes_owner", columnList = "owner_key"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PlazaWishEntity {

    /** 화면이 만든 번호를 그대로 쓰므로 자동 증가가 아니다 */
    @Id
    private Long id;

    @Column(nullable = false, length = 20)
    private String category;

    @Column(nullable = false, length = 20)
    private String author;

    @Column(name = "wish_text", nullable = false, length = 200)
    private String text;

    @Column(nullable = false)
    private Integer cheers;

    /** 익명 방문자 식별자 (본인 소원만 지우고 소식을 알리기 위한 값). 처음부터 걸려 있는 예시 소원은 비어 있다 */
    @Column(name = "owner_key", length = 36)
    private String ownerKey;

    /** 한국 시각 */
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @Column(name = "fulfillment_story", length = 200)
    private String fulfillmentStory;

    @Column(name = "fulfilled_at")
    private LocalDateTime fulfilledAt;

    @Column(name = "congrats_count", nullable = false)
    private Integer congratsCount;
}
