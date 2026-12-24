package com.chunmyung.saju.service;

import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.entity.PlazaReactionEntity;
import com.chunmyung.saju.entity.PlazaWishEntity;
import com.chunmyung.saju.repository.PlazaReactionRepository;
import com.chunmyung.saju.repository.PlazaWishRepository;
import com.chunmyung.saju.security.PublicTextFilter;
import com.chunmyung.saju.security.RateLimiter;
import com.chunmyung.saju.security.RateLimiter.Limit;
import jakarta.annotation.PostConstruct;
import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.function.Supplier;

/**
 * 연등광장의 소원과 응원, 이루어진 소식.
 * <p>광장 화면은 4초마다 목록을 묻는다. 그때마다 DB에 가지 않도록 목록을 메모리(board)에 두고, 누가 무엇을 바꿀 때만
 * DB에 적은 뒤 다시 읽는다. 바꾸는 일은 한 번에 하나씩 처리하므로 응원 수가 어긋나지 않는다.
 */
@Service
@RequiredArgsConstructor
public class PlazaService {

    private static final int MAX_NAME_LENGTH = 20;
    private static final int MAX_TEXT_LENGTH = 200;
    private static final int MAX_CONGRATS_PER_VISITOR = 3;
    /** 화면이 시각으로 만든 번호의 하한. 이보다 작은 번호는 예시 소원과 겹칠 수 있어 받지 않는다 */
    private static final long MIN_CLIENT_ID = 1_000_000_000_000L;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final PlazaWishRepository wishes;
    private final PlazaReactionRepository reactions;
    private final EntityManager entityManager;
    private final TransactionTemplate transaction;
    private final RateLimiter limiter;

    private volatile Board board;

    /** 요청을 보낸 사람. visitor는 익명 쿠키 값, address는 인터넷 주소(도배 확인용) */
    public record Sender(String visitor, String address) {
    }

    @PostConstruct
    void open() {
        change(() -> wishes.count() == 0 ? wishes.saveAll(PlazaExamples.create()) : null);
    }

    public Board board() {
        return board;
    }

    public Wish hang(Long id, String category, String author, String text, Sender sender) {
        PlazaWishEntity wish = newWish(id, category, author, required(text, "소원을 적어 주세요."), sender);
        limitPosts(sender);
        return Wish.of(change(() -> {
            if (wishes.existsByOwnerKeyAndText(sender.visitor(), wish.getText())) {
                throw new IllegalArgumentException("이미 같은 소원을 걸어 두셨습니다.");
            }
            return save(wish);
        }));
    }

    /** 내 소원을 내린다. 이미 없으면 false */
    public boolean takeDown(long id, String visitor) {
        return change(() -> {
            PlazaWishEntity wish = wishes.findById(id).orElse(null);
            if (wish == null) {
                return false;
            }
            onlyOwner(wish, visitor);
            erase(List.of(wish));
            return true;
        });
    }

    public Wish cheer(long id, Sender sender) {
        limitReactions(sender);
        return Wish.of(change(() -> {
            PlazaWishEntity wish = wishes.findById(id)
                    .orElseThrow(() -> new IllegalArgumentException("해당 소원을 찾을 수 없습니다."));
            PlazaReactionEntity mine = reactionOf(wish, sender);
            if (mine.getCheers() == 0) {
                mine.setCheers(1);
                wish.setCheers(wish.getCheers() + 1);
            }
            return wish;
        }));
    }

    public Fulfillment fulfill(Long wishId, String category, String author, String wishText, String story, Sender sender) {
        String news = required(story, "소원이 이루어진 소식을 적어 주세요.");
        PublicTextFilter.check(news);
        limitPosts(sender);
        return Fulfillment.of(change(() -> {
            // 데모 모드에서는 서버가 다시 켜지면 소원이 사라진다. 그 소원의 소식을 전하면 다시 걸고 함께 알린다
            PlazaWishEntity wish = wishId == null ? null : wishes.findById(wishId).orElse(null);
            if (wish == null) {
                wish = save(newWish(wishId, category, author, clip(wishText, "간절히 품었던 소원", MAX_TEXT_LENGTH), sender));
            }
            onlyOwner(wish, sender.visitor());
            if (wish.getFulfilledAt() != null) {
                throw new IllegalArgumentException("이미 이루어진 소식을 전한 소원입니다.");
            }
            wish.setFulfillmentStory(news);
            wish.setFulfilledAt(LocalDateTime.now(KST));
            wish.setCongratsCount(1);
            return wish;
        }));
    }

    public Fulfillment congratulate(long id, Sender sender) {
        limitReactions(sender);
        return Fulfillment.of(change(() -> {
            PlazaWishEntity wish = wishes.findById(id).filter(w -> w.getFulfilledAt() != null)
                    .orElseThrow(() -> new IllegalArgumentException("해당 성취 소식을 찾을 수 없습니다."));
            PlazaReactionEntity mine = reactionOf(wish, sender);
            if (mine.getCongrats() >= MAX_CONGRATS_PER_VISITOR) {
                throw new IllegalArgumentException("축하는 한 분께 세 번까지 보낼 수 있습니다.");
            }
            mine.setCongrats(mine.getCongrats() + 1);
            wish.setCongratsCount(wish.getCongratsCount() + 1);
            return wish;
        }));
    }

    /** 이 방문자가 건 소원과 응원 기록을 모두 지운다. 이미 보낸 응원의 수는 남는다 */
    public void eraseVisitor(String visitor) {
        change(() -> {
            erase(wishes.findByOwnerKey(visitor));
            reactions.deleteByVisitor(visitor);
            return null;
        });
    }

    /** 오래된 소원을 내린다. 예시 소원은 남긴다 */
    public void eraseBefore(LocalDateTime limit) {
        change(() -> {
            erase(wishes.findByOwnerKeyNotNullAndCreatedAtBefore(limit));
            return null;
        });
    }

    /** DB에 적고, 적힌 것을 확인한 다음 메모리의 목록을 새로 읽는다 */
    private synchronized <T> T change(Supplier<T> work) {
        T result = transaction.execute(status -> work.get());
        board = new Board(Long.toString(System.nanoTime(), 36),
                wishes.findTop500ByOrderByCreatedAtDesc().stream().map(Wish::of).toList(),
                wishes.findTop100ByFulfilledAtNotNullOrderByFulfilledAtDesc().stream().map(Fulfillment::of).toList());
        return result;
    }

    private static PlazaWishEntity newWish(Long id, String category, String author, String text, Sender sender) {
        PlazaWishEntity wish = PlazaWishEntity.builder()
                .id(id)
                .category(clip(category, "🌿 건강·장수", MAX_NAME_LENGTH))
                .author(clip(author, "익명의 도반", MAX_NAME_LENGTH))
                .text(text)
                .cheers(1)
                .congratsCount(0)
                .ownerKey(sender.visitor())
                .createdAt(LocalDateTime.now(KST))
                .build();
        PublicTextFilter.check(wish.getCategory(), wish.getAuthor(), wish.getText());
        return wish;
    }

    /** 화면이 만든 번호가 비어 있거나 이미 쓰였으면 새 번호를 준다 */
    private PlazaWishEntity save(PlazaWishEntity wish) {
        long id = wish.getId() != null && wish.getId() >= MIN_CLIENT_ID ? wish.getId() : System.currentTimeMillis() * 1000;
        while (wishes.existsById(id)) {
            id++;
        }
        wish.setId(id);
        entityManager.persist(wish);
        return wish;
    }

    private PlazaReactionEntity reactionOf(PlazaWishEntity wish, Sender sender) {
        return reactions.findByWishIdAndVisitorKey(wish.getId(), sender.visitor())
                .orElseGet(() -> reactions.save(new PlazaReactionEntity(wish.getId(), sender.visitor())));
    }

    private void erase(List<PlazaWishEntity> targets) {
        reactions.deleteByWishIds(targets.stream().map(PlazaWishEntity::getId).toList());
        wishes.deleteAll(targets);
    }

    /** 한 사람은 10분에 5개, 하루 20개까지. 학교나 통신사처럼 여럿이 함께 쓰는 인터넷 주소는 넉넉하게 둔다 */
    private void limitPosts(Sender sender) {
        if (!limiter.allow(new Limit("post:" + sender.visitor(), 5, 20), new Limit("post@" + sender.address(), 40, 200))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "소원을 한꺼번에 많이 거셨습니다. 잠시 쉬었다가 다시 걸어 주세요.");
        }
    }

    private void limitReactions(Sender sender) {
        if (!limiter.allow(new Limit("react@" + sender.address(), 100, 1000))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 쉬었다가 다시 보내 주세요.");
        }
    }

    private static void onlyOwner(PlazaWishEntity wish, String visitor) {
        if (visitor == null || !visitor.equals(wish.getOwnerKey())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "내가 건 소원만 지우거나 소식을 전할 수 있습니다.");
        }
    }

    /** 입력은 적은 그대로 보관하고(HTML 이스케이프는 화면에서 한다) 길이만 제한한다 */
    private static String clip(String value, String fallback, int maxLength) {
        String s = value == null ? "" : value.trim();
        if (s.isEmpty()) {
            return fallback;
        }
        return s.length() > maxLength ? s.substring(0, maxLength) : s;
    }

    private static String required(String value, String emptyMessage) {
        String s = value == null ? "" : value.trim();
        if (s.isEmpty()) {
            throw new IllegalArgumentException(emptyMessage);
        }
        if (s.length() > MAX_TEXT_LENGTH) {
            throw new IllegalArgumentException("내용은 " + MAX_TEXT_LENGTH + "자 이내로 적어 주세요.");
        }
        return s;
    }
}
