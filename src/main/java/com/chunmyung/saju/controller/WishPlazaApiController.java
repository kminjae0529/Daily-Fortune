package com.chunmyung.saju.controller;

import com.chunmyung.saju.dto.ApiResponseDto;
import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.security.VisitorIdentity;
import com.chunmyung.saju.service.PlazaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/plaza")
@Tag(name = "월등재 3D 연등광장 소원 & 성취 축하 API", description = "연등광장 내부 소원판 동기화, 타 이용자 소원 8개 단위(offset) 조회 및 소원 성취 실시간 축하 API")
public class WishPlazaApiController {

    private static final int MAX_PLAYER_NAME_LENGTH = 20;
    private static final int MAX_ACTIVE_PLAYERS = 200;
    private static final long PLAYER_TIMEOUT_MS = 15_000L;

    private final PlazaService plazaService;
    private final VisitorIdentity visitorIdentity;
    private final Map<String, PlazaPresenceDto> activePlayers = new ConcurrentHashMap<>();

    public record WishRequest(Long id, String category, String author, String text) {
    }

    public record FulfillmentRequest(Long wishId, String category, String author, String wishText, String fulfillmentStory) {
    }

    @Data
    public static class PlazaPresenceDto {
        private String clientId;
        private String name;
        private double x;
        private double y;
        private double z;
        private double rotationY;
        private boolean greeting;
        private long lastSeenMs;
    }

    @Operation(summary = "연등광장 내부 실시간 상태 조회 (소원 + 성취 이벤트 + 접속 중인 도반)",
            description = "바뀐 것이 없으면 304로 답해 같은 목록을 다시 보내지 않습니다.")
    @GetMapping("/state")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> getPlazaState() {
        dropAbsentPlayers();
        Board board = plazaService.board();
        List<PlazaPresenceDto> players = List.copyOf(activePlayers.values());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .eTag("W/\"" + board.version() + "-" + players.hashCode() + "\"")
                .body(ApiResponseDto.ok(
                        Map.of(
                                "wishes", board.wishes(),
                                "fulfillments", board.fulfillments(),
                                "players", players,
                                "totalWishes", board.wishes().size()
                        ),
                        "연등광장 실시간 상태를 조회했습니다."
                ));
    }

    @Operation(summary = "연등광장 내부 접속자 위치 및 90도 인사 상태 동기화")
    @PostMapping("/presence")
    public ResponseEntity<ApiResponseDto<PlazaPresenceDto>> updatePresence(@RequestBody PlazaPresenceDto req) {
        if (req.getClientId() == null || req.getClientId().isBlank() || req.getClientId().length() > 64) {
            return ResponseEntity.badRequest().body(ApiResponseDto.fail("clientId가 필요합니다."));
        }
        String name = req.getName() == null || req.getName().isBlank() ? "월등재 도반" : req.getName().trim();
        req.setName(name.substring(0, Math.min(name.length(), MAX_PLAYER_NAME_LENGTH)));
        req.setLastSeenMs(System.currentTimeMillis());
        dropAbsentPlayers();
        if (activePlayers.size() >= MAX_ACTIVE_PLAYERS && !activePlayers.containsKey(req.getClientId())) {
            return ResponseEntity.status(503).body(ApiResponseDto.fail("광장이 가득 찼습니다. 잠시 후 다시 시도해 주세요."));
        }
        activePlayers.put(req.getClientId(), req);
        return ResponseEntity.ok(ApiResponseDto.ok(req, "위치 동기화 완료"));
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

    private void dropAbsentPlayers() {
        long now = System.currentTimeMillis();
        activePlayers.values().removeIf(p -> now - p.getLastSeenMs() > PLAYER_TIMEOUT_MS);
    }
}
