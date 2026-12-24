package com.chunmyung.saju.controller;

import com.chunmyung.saju.dto.ApiResponseDto;
import com.chunmyung.saju.security.VisitorIdentity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicLong;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/plaza")
@Tag(name = "월등재 3D 연등광장 소원 & 성취 축하 API", description = "연등광장 내부 소원판 동기화, 타 이용자 소원 8개 단위(offset) 조회 및 소원 성취 실시간 축하 API")
public class WishPlazaApiController {

    private final CopyOnWriteArrayList<PlazaWishDto> wishes = new CopyOnWriteArrayList<>();
    private final CopyOnWriteArrayList<PlazaFulfillmentDto> fulfillments = new CopyOnWriteArrayList<>();
    private final ConcurrentHashMap<String, AtomicInteger> userCongratsCounter = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, PlazaPresenceDto> activePlayers = new ConcurrentHashMap<>();
    private final AtomicLong idGenerator = new AtomicLong(System.currentTimeMillis() * 1000);
    private static final int MAX_CONGRATS_PER_USER = 3;
    private static final int MAX_TEXT_LENGTH = 200;
    private static final int MAX_NAME_LENGTH = 20;
    private static final int MAX_WISHES = 500;
    private static final int MAX_FULFILLMENTS = 100;
    private static final int MAX_ACTIVE_PLAYERS = 200;
    /** 화면이 시각 기반으로 만든 번호의 하한. 이보다 작은 번호는 예시 소원과 겹칠 수 있어 받지 않는다 */
    private static final long MIN_CLIENT_ID = 1_000_000_000_000L;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final VisitorIdentity visitorIdentity;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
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

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlazaWishDto {
        private long id;
        private String category;
        private String author;
        private String text;
        private int cheers;
        private String date;
        private boolean fulfilled;
        private String fulfillmentStory;
        private int congratsCount;
        /** 작성자(익명 방문자) 식별자. 삭제·성취 권한 확인용이며 응답에는 포함하지 않는다 */
        @JsonIgnore
        private String ownerKey;
        @JsonIgnore
        @Builder.Default
        private Set<String> cheeredBy = ConcurrentHashMap.newKeySet();

        public PlazaWishDto(long id, String category, String author, String text, int cheers, String date,
                            boolean fulfilled, String fulfillmentStory, int congratsCount) {
            this(id, category, author, text, cheers, date, fulfilled, fulfillmentStory, congratsCount,
                    null, ConcurrentHashMap.newKeySet());
        }
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PlazaFulfillmentDto {
        private long id;
        private long wishId;
        private String category;
        private String author;
        private String wishText;
        private String fulfillmentStory;
        private int congratsCount;
        private String date;
    }

    @PostConstruct
    public void seedInitialData() {
        wishes.add(new PlazaWishDto(101L, "🌿 건강·장수", "어머니의 딸 김도반",
                "다음 주 어머니 큰 수술 무사히 잘 마치시고, 다시 환하게 웃으시며 온 가족 모여 따뜻한 밥상 함께할 수 있기를 간절히 기도합니다.",
                284, "2026. 11. 22.", false, null, 0));
        wishes.add(new PlazaWishDto(102L, "🎓 시험·합격", "새벽별 임용고시생",
                "3년 동안 준비한 중등 임용고시, 이번에는 반드시 합격하여 아이들에게 온기를 전하는 교사가 되고 싶습니다.",
                196, "2026. 11. 21.", false, null, 0));
        wishes.add(new PlazaWishDto(103L, "🏡 가족·화목", "두 아이의 가장",
                "우리 네 식구 아프지 않고 날마다 웃음꽃 피는 한 해가 되기를 소망합니다.",
                153, "2026. 11. 20.", false, null, 0));
        wishes.add(new PlazaWishDto(104L, "💰 재물·번창", "작은식당 사장님",
                "골목 작은 국밥집을 시작한 지 1년이 되었습니다. 찾아오시는 손님들 모두 따뜻한 한 끼에 위로받고 가게도 번창하길 기원합니다.",
                138, "2026. 11. 20.", false, null, 0));
        wishes.add(new PlazaWishDto(105L, "💖 애정·인연", "봄날을 기다리는 이",
                "서로의 아픔을 보듬어주고 사계절을 함께 걸어갈 따뜻하고 선한 인연을 만나고 싶습니다.",
                119, "2026. 11. 19.", false, null, 0));
        wishes.add(new PlazaWishDto(106L, "🕊️ 마음·평안", "밤하늘 나그네",
                "불안과 걱정을 내려놓고 오늘 밤은 깊은 잠을 잘 수 있기를, 내일의 나에게 조금 더 다정해질 수 있기를 바랍니다.",
                104, "2026. 11. 19.", false, null, 0));
        wishes.add(new PlazaWishDto(107L, "🎓 시험·합격", "간호학과 4학년",
                "국가고시 전원 합격하고 환자분들의 손을 따뜻하게 잡아주는 멋진 간호사가 되겠습니다!",
                95, "2026. 11. 18.", false, null, 0));
        wishes.add(new PlazaWishDto(108L, "🌿 건강·장수", "효자 손자",
                "할아버지 할머니 오래오래 건강하셔서 손주 결혼하는 모습까지 꼭 지켜봐 주세요.",
                88, "2026. 11. 18.", false, null, 0));
        wishes.add(new PlazaWishDto(109L, "💰 재물·번창", "청년 창업가 박도반",
                "밤낮으로 준비한 첫 서비스가 세상에 좋은 가치를 전하고 팀원들 모두 보람과 결실을 맺기를 바랍니다.",
                79, "2026. 11. 17.", false, null, 0));
        wishes.add(new PlazaWishDto(110L, "🏡 가족·화목", "예비 신부",
                "다가오는 달에 올리는 결혼식과 새로운 출발에 축복과 평안이 가득하기를 소원합니다.",
                72, "2026. 11. 17.", false, null, 0));
        wishes.add(new PlazaWishDto(111L, "🕊️ 마음·평안", "수험생 어머니",
                "그동안 애쓴 우리 아이가 결과에 상관없이 스스로를 자랑스러워하며 평안한 마음을 갖기를 기도합니다.",
                67, "2026. 11. 16.", false, null, 0));
        wishes.add(new PlazaWishDto(112L, "💖 애정·인연", "오랜 친구",
                "멀어진 소중한 인연과 다시 마음이 닿아 웃으며 안부를 나눌 수 있는 날이 오기를 바랍니다.",
                61, "2026. 11. 16.", false, null, 0));
        // 소원 성취 축하 목록은 실제 사용자가 성취 소식을 남기는 이벤트가 발생했을 때만 채워집니다.
    }

    @Operation(summary = "연등광장 내부 실시간 상태 조회 (소원 + 성취 이벤트 + 접속 중인 도반)")
    @GetMapping("/state")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> getPlazaState() {
        long now = System.currentTimeMillis();
        activePlayers.entrySet().removeIf(e -> now - e.getValue().getLastSeenMs() > 15000L);
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "wishes", wishes,
                        "fulfillments", fulfillments,
                        "players", new ArrayList<>(activePlayers.values()),
                        "totalWishes", wishes.size()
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
        req.setName(clip(req.getName(), "월등재 도반", MAX_NAME_LENGTH));
        req.setLastSeenMs(System.currentTimeMillis());
        long now = System.currentTimeMillis();
        activePlayers.values().removeIf(p -> now - p.getLastSeenMs() > 15000L);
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
        int safeOffset = Math.max(0, offset);
        int safeLimit = Math.max(1, Math.min(20, limit));
        int total = wishes.size();
        int end = Math.min(total, safeOffset + safeLimit);
        List<PlazaWishDto> slice = safeOffset < total
                ? new ArrayList<>(wishes.subList(safeOffset, end))
                : List.of();
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "items", slice,
                        "offset", safeOffset,
                        "limit", safeLimit,
                        "total", total
                ),
                "타 이용자 소원 목록을 조회했습니다."
        ));
    }

    @Operation(summary = "새 소원 등록 (내 소원함 + 타 이용자 소원함 동시 반영)")
    @PostMapping("/wishes")
    public ResponseEntity<ApiResponseDto<PlazaWishDto>> createWish(
            @RequestBody Map<String, Object> body, HttpServletRequest request, HttpServletResponse response) {
        String category = clip(body.get("category"), "🌿 건강·장수", MAX_NAME_LENGTH);
        String author = clip(body.get("author"), "익명의 도반", MAX_NAME_LENGTH);
        String text = required(body.get("text"), "소원 내용을 입력해 주세요.");
        String visitor = visitorIdentity.findOrIssue(request, response);
        String today = LocalDate.now(KST).format(DateTimeFormatter.ofPattern("yyyy. MM. dd."));

        PlazaWishDto created = PlazaWishDto.builder()
                .ownerKey(visitor)
                .category(category)
                .author(author)
                .text(text)
                .cheers(1)
                .date(today)
                .fulfilled(false)
                .fulfillmentStory(null)
                .congratsCount(0)
                .build();

        synchronized (wishes) {
            boolean usable = body.get("id") instanceof Number n && n.longValue() >= MIN_CLIENT_ID
                    && wishes.stream().noneMatch(w -> w.getId() == n.longValue());
            created.setId(usable ? ((Number) body.get("id")).longValue() : idGenerator.incrementAndGet());
            wishes.add(0, created);
            while (wishes.size() > MAX_WISHES) {
                wishes.remove(wishes.size() - 1);
            }
        }
        return ResponseEntity.ok(ApiResponseDto.ok(created, "소원이 이루어졌다면, 다시 와서 알려주세요"));
    }

    @Operation(summary = "소원 삭제 (내 소원함 + 타 이용자 소원함 및 관련 성취 이벤트 동시 삭제)")
    @DeleteMapping("/wishes/{id}")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> deleteWish(
            @PathVariable long id, HttpServletRequest request) {
        String visitor = visitorIdentity.find(request);
        Optional<PlazaWishDto> target = findWish(id);
        if (target.isPresent() && !isOwner(target.get(), visitor)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponseDto.fail("내가 적은 소원만 삭제할 수 있습니다."));
        }
        boolean removed = wishes.removeIf(w -> w.getId() == id);
        if (removed) {
            fulfillments.removeIf(f -> f.getWishId() == id);
        }
        return ResponseEntity.ok(ApiResponseDto.ok(
                Map.of(
                        "deletedId", id,
                        "removed", removed,
                        "totalWishes", wishes.size()
                ),
                "소원이 삭제되었습니다."
        ));
    }

    @Operation(summary = "소원 응원하기")
    @PostMapping("/wishes/{id}/cheer")
    public ResponseEntity<ApiResponseDto<PlazaWishDto>> cheerWish(
            @PathVariable long id, HttpServletRequest request, HttpServletResponse response) {
        Optional<PlazaWishDto> target = findWish(id);
        if (target.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponseDto.fail("해당 소원을 찾을 수 없습니다."));
        }
        PlazaWishDto wish = target.get();
        String visitor = visitorIdentity.findOrIssue(request, response);
        synchronized (wish) {
            if (!wish.getCheeredBy().add(visitor)) {
                return ResponseEntity.ok(ApiResponseDto.ok(wish, "이미 응원한 소원입니다."));
            }
            wish.setCheers(wish.getCheers() + 1);
        }
        return ResponseEntity.ok(ApiResponseDto.ok(wish, "도반님의 소원에 따뜻한 응원을 보냈습니다."));
    }

    @Operation(summary = "소원 성취 소식 등록 (연등광장 내부 접속자들에게 축하 알림 발송)")
    @PostMapping("/fulfillments")
    public ResponseEntity<ApiResponseDto<PlazaFulfillmentDto>> reportFulfillment(
            @RequestBody Map<String, Object> body, HttpServletRequest request, HttpServletResponse response) {
        long wishId = body.get("wishId") instanceof Number n ? n.longValue() : 0L;
        String category = clip(body.get("category"), "🌟 소원 성취", MAX_NAME_LENGTH);
        String author = clip(body.get("author"), "월등재 도반", MAX_NAME_LENGTH);
        String wishText = clip(body.get("wishText"), "간절히 품었던 소원", MAX_TEXT_LENGTH);
        String story = required(body.get("fulfillmentStory"), "소원이 이루어진 소식을 적어주세요.");
        String visitor = visitorIdentity.findOrIssue(request, response);

        String today = LocalDate.now(KST).format(DateTimeFormatter.ofPattern("yyyy. MM. dd."));
        // 서버 재시작으로 목록에서 사라진 소원도 성취 소식은 전할 수 있다. 단, 남아 있다면 작성자 본인이어야 한다.
        Optional<PlazaWishDto> target = findWish(wishId);
        if (target.isPresent() && !isOwner(target.get(), visitor)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(ApiResponseDto.fail("내가 적은 소원의 성취만 알릴 수 있습니다."));
        }

        synchronized (fulfillments) {
            if (fulfillments.stream().anyMatch(f -> f.getWishId() == wishId)) {
                return ResponseEntity.badRequest().body(ApiResponseDto.fail("이미 성취 소식을 전한 소원입니다."));
            }
            if (target.isPresent()) {
                PlazaWishDto w = target.get();
                w.setFulfilled(true);
                w.setFulfillmentStory(story);
                w.setCongratsCount(1);
                category = w.getCategory();
                author = w.getAuthor();
                wishText = w.getText();
            }

            PlazaFulfillmentDto dto = PlazaFulfillmentDto.builder()
                    .id(idGenerator.incrementAndGet())
                    .wishId(wishId)
                    .category(category)
                    .author(author)
                    .wishText(wishText)
                    .fulfillmentStory(story)
                    .congratsCount(1)
                    .date(today)
                    .build();

            fulfillments.add(0, dto);
            while (fulfillments.size() > MAX_FULFILLMENTS) {
                fulfillments.remove(fulfillments.size() - 1);
            }
            return ResponseEntity.ok(ApiResponseDto.ok(dto, "소원 성취 소식이 연등광장에 전해졌습니다! 도반들의 축하를 받아보세요."));
        }
    }

    @Operation(summary = "연등광장 내부에서 소원 성취한 도반에게 축하 보내기 (1인당 최대 3회 허용)")
    @PostMapping("/fulfillments/{id}/congratulate")
    public ResponseEntity<ApiResponseDto<PlazaFulfillmentDto>> congratulate(
            @PathVariable long id,
            HttpServletRequest request,
            HttpServletResponse response) {
        if (fulfillments.stream().noneMatch(f -> f.getId() == id)) {
            return ResponseEntity.badRequest().body(ApiResponseDto.fail("해당 성취 소식을 찾을 수 없습니다."));
        }
        String userKey = visitorIdentity.findOrIssue(request, response) + ":" + id;
        int myCount = userCongratsCounter.computeIfAbsent(userKey, k -> new AtomicInteger(0)).incrementAndGet();
        if (myCount > MAX_CONGRATS_PER_USER) {
            return ResponseEntity.badRequest().body(
                    ApiResponseDto.fail("축하는 한 명당 최대 " + MAX_CONGRATS_PER_USER + "번까지만 보낼 수 있습니다. (3/3회 완료)")
            );
        }

        for (PlazaFulfillmentDto f : fulfillments) {
            if (f.getId() == id) {
                f.setCongratsCount(f.getCongratsCount() + 1);
                for (PlazaWishDto w : wishes) {
                    if (w.getId() == f.getWishId()) {
                        w.setCongratsCount(f.getCongratsCount());
                        break;
                    }
                }
                return ResponseEntity.ok(ApiResponseDto.ok(
                        f,
                        f.getAuthor() + " 님에게 따뜻한 축하를 전했습니다! (" + myCount + "/" + MAX_CONGRATS_PER_USER + "회)"
                ));
            }
        }
        return ResponseEntity.badRequest().body(ApiResponseDto.fail("해당 성취 소식을 찾을 수 없습니다."));
    }

    private Optional<PlazaWishDto> findWish(long id) {
        return wishes.stream().filter(w -> w.getId() == id).findFirst();
    }

    private static boolean isOwner(PlazaWishDto wish, String visitor) {
        return visitor != null && visitor.equals(wish.getOwnerKey());
    }

    /** 입력은 원문 그대로 보관하고(HTML 이스케이프는 화면에서 처리) 길이만 제한한다 */
    private static String clip(Object value, String fallback, int maxLength) {
        String s = value == null ? "" : String.valueOf(value).trim();
        if (s.isEmpty()) {
            return fallback;
        }
        return s.length() > maxLength ? s.substring(0, maxLength) : s;
    }

    private static String required(Object value, String emptyMessage) {
        String s = value == null ? "" : String.valueOf(value).trim();
        if (s.isEmpty()) {
            throw new IllegalArgumentException(emptyMessage);
        }
        if (s.length() > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("내용은 " + MAX_TEXT_LENGTH + "자 이내로 적어 주세요.");
        }
        return s;
    }
}
