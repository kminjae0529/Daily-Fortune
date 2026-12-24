package com.chunmyung.saju.service;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.concurrent.TimeUnit;

/** 방문자가 남긴 기록을 지운다. 본인이 지울 때와 보관 기간(1년)이 끝났을 때 쓴다 */
@Service
@RequiredArgsConstructor
public class VisitorRecordService {

    /** 딸린 표가 있는 사주 기록(saju_records)은 따로 지운다 */
    private static final List<String> OTHER_RECORDS =
            List.of("daily_fortunes", "compatibility_records", "tarot_readings", "ai_chat_logs");

    private final JdbcTemplate jdbc;
    private final TransactionTemplate transaction;
    private final PlazaService plazaService;

    /** 사주, 운세, 궁합, 타로, AI 상담, 광장에 건 소원까지 모두 지운다 */
    public void eraseAll(String visitor) {
        eraseRecords("owner_key = ?", visitor);
        plazaService.eraseVisitor(visitor);
    }

    /** 보관함의 사주 기록 하나를 지운다. 내 기록이 아니거나 이미 없으면 false */
    public boolean eraseSaju(long id, String visitor) {
        return transaction.execute(status -> {
            List<Long> person = jdbc.queryForList(
                    "SELECT user_id FROM saju_records WHERE id = ? AND owner_key = ?", Long.class, id, visitor);
            if (person.isEmpty()) {
                return false;
            }
            deleteSajuRecords("id = ?", id);
            // 같은 사람을 본 다른 사주 기록이 없으면 함께 저장된 오늘의 운세와 궁합도 지운다
            Integer left = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM saju_records WHERE user_id = ? AND owner_key = ?", Integer.class, person.get(0), visitor);
            if (left == 0) {
                jdbc.update("DELETE FROM daily_fortunes WHERE user_id = ? AND owner_key = ?", person.get(0), visitor);
                jdbc.update("DELETE FROM compatibility_records WHERE user1_id = ? AND owner_key = ?", person.get(0), visitor);
            }
            deleteUnusedPeople();
            return true;
        });
    }

    /** 1년이 지난 기록은 하루에 한 번 찾아 지운다 */
    @Scheduled(initialDelay = 10, fixedDelay = 24 * 60, timeUnit = TimeUnit.MINUTES)
    public void eraseExpired() {
        LocalDateTime limit = LocalDateTime.now().minusYears(1);
        eraseRecords("created_at < ?", limit);
        plazaService.eraseBefore(limit);
    }

    private void eraseRecords(String condition, Object value) {
        transaction.executeWithoutResult(status -> {
            deleteSajuRecords(condition, value);
            for (String table : OTHER_RECORDS) {
                jdbc.update("DELETE FROM " + table + " WHERE " + condition, value);
            }
            deleteUnusedPeople();
        });
    }

    private void deleteSajuRecords(String condition, Object value) {
        for (String detail : List.of("sinsal_records", "five_elements_balances")) {
            jdbc.update("DELETE FROM " + detail + " WHERE saju_record_id IN (SELECT id FROM saju_records WHERE " + condition + ")", value);
        }
        jdbc.update("DELETE FROM saju_records WHERE " + condition, value);
    }

    /** 이름과 생년월일은 users에 따로 있으므로, 이제 어느 기록에도 쓰이지 않는 사람은 함께 지운다 */
    private void deleteUnusedPeople() {
        jdbc.update("""
                DELETE FROM users WHERE
                    NOT EXISTS (SELECT 1 FROM saju_records r WHERE r.user_id = users.id)
                    AND NOT EXISTS (SELECT 1 FROM daily_fortunes r WHERE r.user_id = users.id)
                    AND NOT EXISTS (SELECT 1 FROM compatibility_records r WHERE r.user1_id = users.id OR r.user2_id = users.id)
                    AND NOT EXISTS (SELECT 1 FROM tarot_readings r WHERE r.user_id = users.id)
                    AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.user_id = users.id)
                """);
    }
}
