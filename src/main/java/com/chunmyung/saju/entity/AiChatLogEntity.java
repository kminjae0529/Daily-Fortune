package com.chunmyung.saju.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "ai_chat_logs", indexes = @Index(name = "idx_ai_chat_logs_owner", columnList = "owner_key"))
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiChatLogEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_name", length = 50)
    private String userName;

    @Column(name = "ilju_name", length = 30)
    private String iljuName;

    @Column(name = "yongsin", length = 30)
    private String yongsin;

    @Column(name = "intent_category", nullable = false, length = 40)
    private String intentCategory;

    @Column(name = "user_message", nullable = false, columnDefinition = "TEXT")
    private String userMessage;

    @Column(name = "ai_response", nullable = false, columnDefinition = "TEXT")
    private String aiResponse;

    /** 익명 방문자 식별자 (본인 기록만 조회하기 위한 값, 외부에 노출하지 않음) */
    @JsonIgnore
    @Column(name = "owner_key", length = 36)
    private String ownerKey;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
