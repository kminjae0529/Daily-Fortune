package com.chunmyung.saju.controller;

import com.chunmyung.saju.dto.ApiResponseDto;
import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.security.PublicTextFilter;
import com.chunmyung.saju.security.RateLimiter;
import com.chunmyung.saju.security.VisitorIdentity;
import com.chunmyung.saju.service.PlazaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/plaza")
@Tag(name = "월등재 3D 연등광장 소원 & 성취 축하 API", description = "연등광장 내부 소원판 동기화, 실시간 접속자 동기화·인사·말풍선 채팅, 타 이용자 소원 8개 단위(offset) 조회 및 소원 성취 실시간 축하 API")
public class WishPlazaApiController {

    private static final int MAX_PLAYER_NAME_LENGTH = 20;
    private static final int MAX_CLIENT_ID_LENGTH = 64;
    private static final int MAX_CHAT_LENGTH = 60;
    private static final int MAX_ACTIVE_PLAYERS = 200;
    private static final long PLAYER_TIMEOUT_MS = 15_000L;
    private static final long CHAT_TTL_MS = 10_000L;
    private static final long GREET_TTL_MS = 8_000L;
    private static final Set<String> ALLOWED_LOOKS = Set.of("me", "seoyeon", "jihun", "haneul", "minsu", "sua");

    private final PlazaService plazaService;
    private final VisitorIdentity visitorIdentity;
    private final RateLimiter rateLimiter;
    private final Map<String, PlazaPresenceDto> activePlayers = new ConcurrentHashMap<>();

    public record WishRequest(Long id, String category, String author, String text) {
    }

    public record FulfillmentRequest(Long wishId, String category, String author, String wishText, String fulfillmentStory) {
    }

    public record ChatRequest(String clientId, String name, String look, String text) {
    }

    @Data
    public static class PlazaPresenceDto {
        private String clientId;
        private String name;
        private String look;
        private double x;
        private double y;
        private double z;
        private double rotationY;
        private boolean moving;
        private double speed;
        private boolean praying;
        private double bowPhase;
        private boolean greeting;
        private String greetTargetId;
        private long greetSeq;
        private long greetAtMs;
        private String chatText;
        private long chatSeq;
        private long chatAtMs;
        private long lastSeenMs;
    }

    @Operation(summary = "연등광장 내부 실시간 상태 조회 (소원 + 성취 이벤트 + 접속 중인 도반)",
            description = "바뀐 것이 없으면 304로 답해 같은 목록을 다시 보내지 않습니다.")
    @GetMapping("/state")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> getPlazaState() {
        long now = System.currentTimeMillis();
        dropAbsentPlayers(now);
        Board board = plazaService.board();
        List<PlazaPresenceDto> players = snapshotPlayers(now);
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .eTag("W/\"" + board.version() + "-" + players.hashCode() + "\"")
                .body(ApiResponseDto.ok(
                        Map.of(
                                "wishes", board.wishes(),
                                "fulfillments", board.fulfillments(),
                                "players", players,
                                "onlineCount", players.size(),
                                "serverTimeMs", now,
                                "totalWishes", board.wishes().size()
                        ),
                        "연등광장 실시간 상태를 조회했습니다."
                ));
    }

    @Operation(summary = "연등광장 내부 접속자 위치·동작·90도 인사 실시간 동기화")
    @PostMapping("/presence")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> updatePresence(@RequestBody PlazaPresenceDto req) {
        String clientId = normalizeClientId(req.getClientId());
        String cleanName = normalizeName(req.getName());
        PublicTextFilter.check(cleanName);
        String cleanLook = normalizeLook(req.getLook());

        long now = System.currentTimeMillis();
        dropAbsentPlayers(now);
        if (activePlayers.size() >= MAX_ACTIVE_PLAYERS && !activePlayers.containsKey(clientId)) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponseDto.fail("광장이 가득 찼습니다. 잠시 후 다시 시도해 주세요."));
        }

        PlazaPresenceDto stored = activePlayers.compute(clientId, (id, prev) -> {
            PlazaPresenceDto next = new PlazaPresenceDto();
            next.setClientId(id);
            next.setName(cleanName);
            next.setLook(cleanLook);
            next.setX(clampFinite(req.getX(), -46.0, 46.0, 0.0));
            next.setY(clampFinite(req.getY(), -2.0, 30.0, 0.0));
            next.setZ(clampFinite(req.getZ(), -76.0, 48.0, 17.0));
            next.setRotationY(Double.isFinite(req.getRotationY()) ? req.getRotationY() : Math.PI);
            next.setMoving(req.isMoving());
            next.setSpeed(clampFinite(req.getSpeed(), 0.0, 12.0, 0.0));
            next.setPraying(req.isPraying());
            next.setBowPhase(clampFinite(req.getBowPhase(), 0.0, 1.0, 0.0));
            next.setGreeting(req.isGreeting());
            next.setLastSeenMs(now);

            // 90도 인사 시퀀스가 올라갔을 때만 서버 시각을 새로 찍는다(기기 시계 오차 방지)
            long prevGreetSeq = prev == null ? 0L : prev.getGreetSeq();
            if (req.getGreetSeq() > prevGreetSeq && req.getGreetTargetId() != null && !req.getGreetTargetId().isBlank()) {
                next.setGreetSeq(req.getGreetSeq());
                next.setGreetTargetId(clipId(req.getGreetTargetId()));
                next.setGreetAtMs(now);
            } else if (prev != null && prev.getGreetAtMs() > 0 && now - prev.getGreetAtMs() <= GREET_TTL_MS) {
                next.setGreetSeq(prev.getGreetSeq());
                next.setGreetTargetId(prev.getGreetTargetId());
                next.setGreetAtMs(prev.getGreetAtMs());
            } else {
                next.setGreetSeq(Math.max(prevGreetSeq, req.getGreetSeq()));
                next.setGreetTargetId(null);
                next.setGreetAtMs(0L);
            }

            // 말풍선은 서버가 관리하며 유지 시간(10초)이 지나면 자동으로 지운다
            if (prev != null && prev.getChatText() != null && now - prev.getChatAtMs() <= CHAT_TTL_MS) {
                next.setChatText(prev.getChatText());
                next.setChatSeq(prev.getChatSeq());
                next.setChatAtMs(prev.getChatAtMs());
            } else if (prev != null) {
                next.setChatSeq(prev.getChatSeq());
            }
            return next;
        });

        List<PlazaPresenceDto> players = snapshotPlayers(now);
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "me", stored,
                        "players", players,
                        "onlineCount", players.size(),
                        "serverTimeMs", now
                ),
                "위치 동기화 완료"
        ));
    }

    @Operation(summary = "연등광장 실시간 한 줄 말풍선 보내기",
            description = "금칙어·URL·연락처를 검사한 뒤 광장 내 모든 접속자 화면의 아바타 위에 말풍선을 띄웁니다.")
    @PostMapping("/chat")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> sendPlazaChat(
            @RequestBody ChatRequest req, HttpServletRequest request, HttpServletResponse response) {
        String clientId = normalizeClientId(req.clientId());
        String text = req.text() == null ? "" : req.text().trim();
        if (text.isBlank()) {
            throw new IllegalArgumentException("전할 말을 적어 주세요.");
        }
        if (text.length() > MAX_CHAT_LENGTH) {
            throw new IllegalArgumentException("한 줄 대화는 " + MAX_CHAT_LENGTH + "자 이내로 적어 주세요.");
        }
        String cleanName = normalizeName(req.name());
        PublicTextFilter.check(cleanName, text);

        PlazaService.Sender s = sender(request, response);
        boolean allowed = rateLimiter.allow(
                new RateLimiter.Limit("plaza-chat:visitor:" + s.visitor(), 40, 300),
                new RateLimiter.Limit("plaza-chat:ip:" + s.address(), 80, 600)
        );
        if (!allowed) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 숨을 고른 뒤 다시 말을 건네 주세요.");
        }

        long now = System.currentTimeMillis();
        dropAbsentPlayers(now);
        if (activePlayers.size() >= MAX_ACTIVE_PLAYERS && !activePlayers.containsKey(clientId)) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(ApiResponseDto.fail("광장이 가득 찼습니다. 잠시 후 다시 시도해 주세요."));
        }

        String cleanLook = normalizeLook(req.look());
        PlazaPresenceDto stored = activePlayers.compute(clientId, (id, prev) -> {
            PlazaPresenceDto next = new PlazaPresenceDto();
            if (prev != null) {
                next.setClientId(prev.getClientId());
                next.setName(req.name() != null && !req.name().isBlank() ? cleanName : prev.getName());
                next.setLook(prev.getLook() != null ? prev.getLook() : cleanLook);
                next.setX(prev.getX());
                next.setY(prev.getY());
                next.setZ(prev.getZ());
                next.setRotationY(prev.getRotationY());
                next.setMoving(prev.isMoving());
                next.setSpeed(prev.getSpeed());
                next.setPraying(prev.isPraying());
                next.setBowPhase(prev.getBowPhase());
                next.setGreeting(prev.isGreeting());
                next.setGreetTargetId(prev.getGreetTargetId());
                next.setGreetSeq(prev.getGreetSeq());
                next.setGreetAtMs(prev.getGreetAtMs());
                next.setChatSeq(prev.getChatSeq() + 1L);
            } else {
                next.setClientId(id);
                next.setName(cleanName);
                next.setLook(cleanLook);
                next.setZ(17.0);
                next.setRotationY(Math.PI);
                next.setChatSeq(1L);
            }
            next.setChatText(text);
            next.setChatAtMs(now);
            next.setLastSeenMs(now);
            return next;
        });

        List<PlazaPresenceDto> players = snapshotPlayers(now);
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "me", stored,
                        "players", players,
                        "onlineCount", players.size(),
                        "serverTimeMs", now
                ),
                "말풍선을 띄웠습니다."
        ));
    }

    @Operation(summary = "연등광장 접속 종료 알림 (sendBeacon 호환)")
    @PostMapping("/presence/{clientId}/leave")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> leavePresencePost(@PathVariable String clientId) {
        return removePlayer(clientId);
    }

    @Operation(summary = "연등광장 접속 종료 (DELETE)")
    @DeleteMapping("/presence/{clientId}")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> leavePresenceDelete(@PathVariable String clientId) {
        return removePlayer(clientId);
    }

    private ResponseEntity<ApiResponseDto<Map<String, Object>>> removePlayer(String clientId) {
        String cleanId = clientId == null ? "" : clientId.trim();
        boolean removed = !cleanId.isEmpty() && cleanId.length() <= MAX_CLIENT_ID_LENGTH
                && activePlayers.remove(cleanId) != null;
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of("removed", removed, "onlineCount", activePlayers.size()),
                "광장 접속을 종료했습니다."
        ));
    }

    @Operation(summary = "타 이용자 소원함 페이지네이션 조회 (기본 limit=8, offset 단위)")
    @GetMapping("/wishes")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> getPaginatedWishes(
            @RequestParam(defaultValue = "0") int offset,
            @RequestParam(defaultValue = "8") int limit) {
        List<Wish> wishes = plazaService.board().wishes();
        int safeOffset = Math.max(0, offset);
        int safeLimit = Math.max(1, Math.min(20, limit));
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "items", wishes.stream().skip(safeOffset).limit(safeLimit).toList(),
                        "offset", safeOffset,
                        "limit", safeLimit,
                        "total", wishes.size()
                ),
                "타 이용자 소원 목록을 조회했습니다."
        ));
    }

    @Operation(summary = "새 소원 등록 (내 소원함 + 타 이용자 소원함 동시 반영)",
            description = "한 사람이 10분에 5개, 하루 20개까지 걸 수 있습니다. 홈페이지 주소·연락처·광고·욕설이 든 글은 받지 않습니다.")
    @PostMapping("/wishes")
    public ResponseEntity<ApiResponseDto<Wish>> createWish(
            @RequestBody WishRequest req, HttpServletRequest request, HttpServletResponse response) {
        Wish wish = plazaService.hang(req.id(), req.category(), req.author(), req.text(), sender(request, response));
        return ResponseEntity.ok(ApiResponseDto.ok(wish, "소원이 이루어졌다면, 다시 와서 알려주세요"));
    }

    @Operation(summary = "소원 삭제 (내 소원함 + 타 이용자 소원함 및 관련 성취 이벤트 동시 삭제)")
    @DeleteMapping("/wishes/{id}")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> deleteWish(@PathVariable long id, HttpServletRequest request) {
        boolean removed = plazaService.takeDown(id, visitorIdentity.find(request));
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "deletedId", id,
                        "removed", removed,
                        "totalWishes", plazaService.board().wishes().size()
                ),
                "소원이 삭제되었습니다."
        ));
    }

    @Operation(summary = "소원 응원하기 (소원마다 한 사람이 한 번만 셉니다)")
    @PostMapping("/wishes/{id}/cheer")
    public ResponseEntity<ApiResponseDto<Wish>> cheerWish(
            @PathVariable long id, HttpServletRequest request, HttpServletResponse response) {
        return ResponseEntity.ok(ApiResponseDto.ok(plazaService.cheer(id, sender(request, response)), "따뜻한 응원을 보냈습니다."));
    }

    @Operation(summary = "소원 성취 소식 등록 (연등광장 내부 접속자들에게 축하 알림 발송)")
    @PostMapping("/fulfillments")
    public ResponseEntity<ApiResponseDto<Fulfillment>> reportFulfillment(
            @RequestBody FulfillmentRequest req, HttpServletRequest request, HttpServletResponse response) {
        Fulfillment news = plazaService.fulfill(req.wishId(), req.category(), req.author(), req.wishText(),
                req.fulfillmentStory(), sender(request, response));
        return ResponseEntity.ok(ApiResponseDto.ok(news, "소원 성취 소식이 연등광장에 전해졌습니다! 도반들의 축하를 받아보세요."));
    }

    @Operation(summary = "연등광장 내부에서 소원 성취한 도반에게 축하 보내기 (1인당 최대 3회 허용)")
    @PostMapping("/fulfillments/{id}/congratulate")
    public ResponseEntity<ApiResponseDto<Fulfillment>> congratulate(
            @PathVariable long id, HttpServletRequest request, HttpServletResponse response) {
        Fulfillment news = plazaService.congratulate(id, sender(request, response));
        return ResponseEntity.ok(ApiResponseDto.ok(news, news.author() + " 님에게 따뜻한 축하를 전했습니다!"));
    }

    private PlazaService.Sender sender(HttpServletRequest request, HttpServletResponse response) {
        return new PlazaService.Sender(visitorIdentity.findOrIssue(request, response), VisitorIdentity.addressOf(request));
    }

    private void dropAbsentPlayers(long now) {
        activePlayers.values().removeIf(p -> now - p.getLastSeenMs() > PLAYER_TIMEOUT_MS);
    }

    private List<PlazaPresenceDto> snapshotPlayers(long now) {
        return activePlayers.values().stream()
                .filter(p -> now - p.getLastSeenMs() <= PLAYER_TIMEOUT_MS)
                .map(p -> copyWithFreshChat(p, now))
                .toList();
    }

    private static PlazaPresenceDto copyWithFreshChat(PlazaPresenceDto p, long now) {
        PlazaPresenceDto copy = new PlazaPresenceDto();
        copy.setClientId(p.getClientId());
        copy.setName(p.getName());
        copy.setLook(p.getLook());
        copy.setX(p.getX());
        copy.setY(p.getY());
        copy.setZ(p.getZ());
        copy.setRotationY(p.getRotationY());
        copy.setMoving(p.isMoving());
        copy.setSpeed(p.getSpeed());
        copy.setPraying(p.isPraying());
        copy.setBowPhase(p.getBowPhase());
        copy.setGreeting(p.isGreeting());
        copy.setGreetSeq(p.getGreetSeq());
        if (p.getGreetAtMs() > 0 && now - p.getGreetAtMs() <= GREET_TTL_MS) {
            copy.setGreetTargetId(p.getGreetTargetId());
            copy.setGreetAtMs(p.getGreetAtMs());
        }
        copy.setChatSeq(p.getChatSeq());
        if (p.getChatText() != null && now - p.getChatAtMs() <= CHAT_TTL_MS) {
            copy.setChatText(p.getChatText());
            copy.setChatAtMs(p.getChatAtMs());
        }
        copy.setLastSeenMs(p.getLastSeenMs());
        return copy;
    }

    private static final java.util.regex.Pattern SAFE_CLIENT_ID = java.util.regex.Pattern.compile("^[A-Za-z0-9_-]{1,64}$");

    private static String normalizeClientId(String raw) {
        if (raw == null) {
            throw new IllegalArgumentException("clientId가 필요합니다.");
        }
        String trimmed = raw.trim();
        if (!SAFE_CLIENT_ID.matcher(trimmed).matches()) {
            throw new IllegalArgumentException("올바른 clientId가 필요합니다.");
        }
        return trimmed;
    }

    private static String clipId(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        return SAFE_CLIENT_ID.matcher(trimmed).matches() ? trimmed : null;
    }

    private static String normalizeName(String raw) {
        String name = raw == null || raw.isBlank() ? "월등재 도반" : raw.trim();
        return name.substring(0, Math.min(name.length(), MAX_PLAYER_NAME_LENGTH));
    }

    private static String normalizeLook(String raw) {
        if (raw == null) return "me";
        String key = raw.trim();
        return ALLOWED_LOOKS.contains(key) ? key : "me";
    }

    private static double clampFinite(double value, double min, double max, double fallback) {
        if (!Double.isFinite(value)) return fallback;
        return Math.max(min, Math.min(max, value));
    }
}
