package com.chunmyung.saju.controller;

import com.chunmyung.saju.dto.ApiResponseDto;
import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.security.VisitorIdentity;
import com.chunmyung.saju.service.PlazaCrowdService;
import com.chunmyung.saju.service.PlazaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/plaza")
@Tag(name = "월등재 3D 연등광장 소원 & 성취 축하 API", description = "연등광장 내부 소원판 동기화, 함께 있는 사람들의 움직임과 한 줄 대화, 타 이용자 소원 8개 단위(offset) 조회 및 소원 성취 실시간 축하 API")
public class WishPlazaApiController {

    private final PlazaService plazaService;
    private final PlazaCrowdService crowdService;
    private final VisitorIdentity visitorIdentity;

    public record WishRequest(Long id, String category, String author, String text) {
    }

    public record FulfillmentRequest(Long wishId, String category, String author, String wishText, String fulfillmentStory) {
    }

    public record TalkRequest(Step me, String text) {
    }

    @Operation(summary = "연등광장 내부 소원과 성취 소식 조회",
            description = "바뀐 것이 없으면 304로 답해 같은 목록을 다시 보내지 않습니다.")
    @GetMapping("/state")
    public ResponseEntity<ApiResponseDto<Map<String, Object>>> getPlazaState() {
        Board board = plazaService.board();
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noCache())
                .eTag("W/\"" + board.version() + "\"")
                .body(ApiResponseDto.ok(
                        Map.of(
                                "wishes", board.wishes(),
                                "fulfillments", board.fulfillments(),
                                "totalWishes", board.wishes().size()
                        ),
                        "연등광장 실시간 상태를 조회했습니다."
                ));
    }

    @Operation(summary = "광장에서 내 자리와 몸짓을 알리고, 함께 있는 사람들과 새로 나온 말을 받기",
            description = "key는 화면이 만든 비밀 열쇠(영문·숫자 16~64자)로 응답에는 담기지 않습니다. 15초 동안 소식이 없으면 광장을 나간 것으로 봅니다. "
                    + "nextMs는 다음에 물을 때까지 쉴 시간입니다.")
    @PostMapping("/presence")
    public ResponseEntity<ApiResponseDto<Crowd>> step(@RequestBody Step step, HttpServletRequest request) {
        return ResponseEntity.ok(ApiResponseDto.ok(crowdService.step(step, VisitorIdentity.addressOf(request)), "내 모습을 알렸습니다."));
    }

    @Operation(summary = "광장에 있는 모두에게 한 줄 말 건네기",
            description = "60자까지 보낼 수 있습니다. 홈페이지 주소·연락처·광고·욕설이 든 말은 받지 않습니다. 지난 말은 10분 동안 서버 메모리에만 둡니다.")
    @PostMapping("/chat")
    public ResponseEntity<ApiResponseDto<Crowd>> talk(
            @RequestBody TalkRequest req, HttpServletRequest request, HttpServletResponse response) {
        return ResponseEntity.ok(ApiResponseDto.ok(crowdService.talk(req.me(), req.text(), sender(request, response)), "말을 건넸습니다."));
    }

    @Operation(summary = "광장에서 나가기", description = "본문에 비밀 열쇠(key)만 글자 그대로 담아 보냅니다. 창을 닫을 때 쓰는 sendBeacon에 맞춘 모양입니다.")
    @PostMapping("/leave")
    public ResponseEntity<ApiResponseDto<Void>> leave(InputStream key) throws IOException {
        crowdService.leave(new String(key.readNBytes(64), StandardCharsets.US_ASCII)); // 열쇠보다 긴 글은 읽지 않는다
        return ResponseEntity.ok(ApiResponseDto.ok(null, "광장에서 나갔습니다."));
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
}
