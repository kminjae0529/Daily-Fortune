package com.chunmyung.saju.entity;

import jakarta.persistence.*;
import lombok.*;

/** 한 방문자가 한 소원에 보낸 응원과 축하의 횟수 (응원은 한 번, 축하는 세 번까지) */
@Entity
@Table(name = "plaza_reactions",
        uniqueConstraints = @UniqueConstraint(name = "uk_plaza_reactions", columnNames = {"wish_id", "visitor_key"}))
@Getter
@Setter
@NoArgsConstructor
public class PlazaReactionEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "wish_id", nullable = false)
    private Long wishId;

    @Column(name = "visitor_key", nullable = false, length = 36)
    private String visitorKey;

    @Column(name = "cheers", nullable = false)
    private Integer cheers;

    @Column(name = "congrats", nullable = false)
    private Integer congrats;

    public PlazaReactionEntity(Long wishId, String visitorKey) {
        this.wishId = wishId;
        this.visitorKey = visitorKey;
        this.cheers = 0;
        this.congrats = 0;
    }
}
