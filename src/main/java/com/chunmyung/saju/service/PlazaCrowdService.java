package com.chunmyung.saju.service;

import com.chunmyung.saju.dto.PlazaDtos.*;
import com.chunmyung.saju.security.PublicTextFilter;
import com.chunmyung.saju.security.RateLimiter;
import com.chunmyung.saju.security.RateLimiter.Limit;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.text.Normalizer;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * 연등광장에 지금 와 있는 사람들과 방금 나눈 말. 서버 메모리에만 두고 DB에는 남기지 않는다.
 * <p>화면은 저만 아는 열쇠(key)로 제 모습을 알리고, 다른 사람에게는 서버가 지은 번호(id)만 보인다.
 * 그래서 남의 번호를 알아도 그 사람인 척 말하거나, 움직이게 하거나, 내보낼 수 없다.
 */
@Service
public class PlazaCrowdService {

    /** 무료 서버가 버틸 만큼만 받는다 */
    static final int MAX_PEOPLE = 60;
    /** 한 곳(집, 학교, 통신사)에서 들어올 수 있는 수. 한 사람이 가짜 손님으로 광장을 다 채우지 못하게 한다 */
    static final int MAX_PER_ADDRESS = 30;
    private static final long ABSENT_AFTER_MS = 15_000;

    private static final int MAX_NAME_LENGTH = 15;
    private static final int MAX_TALK_LENGTH = 60;
    private static final long TALK_GAP_MS = 1_000;
    private static final int TALK_KEPT = 50;
    private static final long TALK_KEPT_MS = Duration.ofMinutes(10).toMillis();

    private static final Pattern KEY = Pattern.compile("[A-Za-z0-9_-]{16,64}");
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{1,16}");
    private static final Pattern WORD = Pattern.compile("[a-z0-9]{1,12}");
    /** 줄바꿈, 글자 방향을 뒤집는 부호, 빈칸으로 보이는 글자. 이모지를 잇는 글자(U+200D)는 둔다 */
    private static final Pattern UNSEEN = Pattern.compile("[\\p{Cc}\\p{Cf}\\p{Z}\\u115F\\u1160\\u3164\\uFFA0\\u2800&&[^\\u200D]]+");
    private static final Pattern PILED_MARKS = Pattern.compile("(\\p{Mn}{2})\\p{Mn}+");
    private static final Pattern STAFF = Pattern.compile("(운영|관리)(자|인|진|팀)|매니저|스태프|스탭|어드민|시스템|admin|official|^월등재$");

    private final RateLimiter limiter;
    private final LongSupplier clock;
    private final byte[] salt = new byte[16];
    private final Map<String, Guest> guests = new LinkedHashMap<>();
    private final ArrayDeque<Talk> talks = new ArrayDeque<>();
    private long lastTalkAt;

    private static final class Guest {
        final String id;
        final String address;
        String asked;   // 화면이 바란 이름
        String name;    // 광장에서 쓰는 이름. 같은 이름이 있으면 뒤에 숫자가 붙는다
        Person shown;   // 남에게 보이는 모습
        long seenAt;
        long talkedAt;

        Guest(String id, String address) {
            this.id = id;
            this.address = address;
        }
    }

    @Autowired
    public PlazaCrowdService(RateLimiter limiter) {
        this(limiter, System::currentTimeMillis);
    }

    PlazaCrowdService(RateLimiter limiter, LongSupplier clock) {
        this.limiter = limiter;
        this.clock = clock;
        new SecureRandom().nextBytes(salt);
    }

    /** 내 모습을 알리고 다른 사람들의 모습과 새로 나온 말을 받는다. 처음 부르면 광장에 들어선다 */
    public synchronized Crowd step(Step step, String address) {
        return answer(arrive(step, address), step);
    }

    public synchronized Crowd talk(Step step, String text, PlazaService.Sender sender) {
        String line = tidy(text);
        if (line.isEmpty()) {
            throw new IllegalArgumentException("전할 말을 적어 주세요.");
        }
        if (line.length() > MAX_TALK_LENGTH) {
            throw new IllegalArgumentException("한 줄 대화는 " + MAX_TALK_LENGTH + "자 이내로 적어 주세요.");
        }
        PublicTextFilter.check(line);
        Guest me = arrive(step, sender.address());
        long now = clock.getAsLong();
        if (now - me.talkedAt < TALK_GAP_MS || !limiter.allow(
                new Limit("plaza-talk:visitor:" + sender.visitor(), 100, 600),
                new Limit("plaza-talk:address:" + sender.address(), 300, 2000))) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, "잠시 숨을 고른 뒤 다시 말을 건네 주세요.");
        }
        me.talkedAt = now;
        lastTalkAt = Math.max(now, lastTalkAt + 1); // 보낸 시각이 곧 번호라 겹치지 않게 한다
        talks.addLast(new Talk(lastTalkAt, me.id, me.name, line));
        if (talks.size() > TALK_KEPT) {
            talks.removeFirst();
        }
        return answer(me, step);
    }

    public synchronized void leave(String key) {
        guests.remove(key);
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.MINUTES)
    public synchronized void forgetPast() {
        long now = clock.getAsLong();
        guests.values().removeIf(guest -> now - guest.seenAt > ABSENT_AFTER_MS);
        talks.removeIf(talk -> now - talk.at() > TALK_KEPT_MS);
    }

    private Guest arrive(Step step, String address) {
        if (step == null || step.key() == null || !KEY.matcher(step.key()).matches()) {
            throw new IllegalArgumentException("광장이 새로워졌습니다. 화면을 새로고침한 뒤 다시 들어와 주세요.");
        }
        forgetPast();
        String asked = clip(tidy(step.name()), MAX_NAME_LENGTH);
        Guest guest = guests.get(step.key());
        boolean isNew = guest == null;
        if (isNew) {
            checkRoom(address);
            guest = new Guest(idOf(step.key()), address);
        }
        if (isNew || !asked.equals(guest.asked)) {
            guest.name = nameFor(asked, guest);
            guest.asked = asked;
        }
        guest.seenAt = clock.getAsLong();
        guest.shown = shownAs(guest, step);
        guests.put(step.key(), guest);
        return guest;
    }

    private void checkRoom(String address) {
        if (guests.size() >= MAX_PEOPLE) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "지금은 광장이 가득 찼습니다. 자리가 나면 다른 분들과 함께 거닐 수 있습니다.");
        }
        if (guests.values().stream().filter(guest -> guest.address.equals(address)).count() >= MAX_PER_ADDRESS) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "같은 인터넷에서 들어온 분이 많습니다. 자리가 나면 다른 분들과 함께 거닐 수 있습니다.");
        }
    }

    private Crowd answer(Guest me, Step step) {
        long since = step.since() == null ? 0 : step.since();
        List<Person> people = guests.values().stream().filter(guest -> guest != me).map(guest -> guest.shown).toList();
        List<Talk> news = talks.stream().filter(talk -> talk.at() > since).toList();
        return new Crowd(me.id, me.name, people, guests.size(), news, clock.getAsLong(), nextMs(guests.size()));
    }

    /** 다음에 물을 때까지 쉴 시간. 사람이 많을수록 길게 해 서버가 밀리지 않게 한다 */
    private static int nextMs(int people) {
        return people <= 1 ? 1500 : people <= 12 ? 400 : people <= 30 ? 700 : 1100;
    }

    private static Person shownAs(Guest guest, Step step) {
        String greetTo = step.greetTo() != null && ID.matcher(step.greetTo()).matches() ? step.greetTo() : null;
        return new Person(guest.id, guest.name, word(step.look(), "me"),
                within(step.x(), -46, 46, 0), within(step.z(), -76, 48, 17), within(step.turn(), -1000, 1000, Math.PI),
                word(step.act(), "idle"), within(step.phase(), 0, 60, 0),
                step.hops() == null ? 0 : step.hops(), step.clock() == null ? 0 : step.clock(),
                greetTo, greetTo == null ? null : step.greetNo());
    }

    /** 같은 이름이 이미 있으면 "달빛 여우 2"처럼 숫자를 붙인다 */
    private String nameFor(String asked, Guest me) {
        PublicTextFilter.check(asked);
        if (STAFF.matcher(alike(asked).replaceAll("[^\\p{L}\\p{N}]", "")).find()) {
            throw new IllegalArgumentException("운영자로 오해할 수 있는 이름은 쓸 수 없습니다. 다른 이름을 적어 주세요.");
        }
        String name = asked.isEmpty() ? "도반" : asked;
        Set<String> taken = guests.values().stream().filter(guest -> guest != me).map(guest -> alike(guest.name)).collect(Collectors.toSet());
        String free = name;
        for (int n = 2; taken.contains(alike(free)); n++) {
            free = name + " " + n;
        }
        return free;
    }

    /** 띄어쓰기나 전각 글자만 다른 이름은 같은 이름으로 본다 */
    private static String alike(String name) {
        return Normalizer.normalize(name, Normalizer.Form.NFKC).replaceAll("[\\s\\p{Cf}]", "").toLowerCase(Locale.ROOT);
    }

    private static String tidy(String raw) {
        return raw == null ? "" : PILED_MARKS.matcher(UNSEEN.matcher(raw).replaceAll(" ")).replaceAll("$1").strip();
    }

    /** 이모지 한가운데서 자르지 않는다 */
    private static String clip(String text, int max) {
        if (text.length() <= max) {
            return text;
        }
        return text.substring(0, Character.isHighSurrogate(text.charAt(max - 1)) ? max - 1 : max).strip();
    }

    private static String word(String raw, String fallback) {
        return raw != null && WORD.matcher(raw).matches() ? raw : fallback;
    }

    private static double within(Double value, double min, double max, double fallback) {
        return value == null || !Double.isFinite(value) ? fallback : Math.max(min, Math.min(max, value));
    }

    /** 같은 열쇠로 다시 들어오면 같은 번호가 되고, 번호로는 열쇠를 알아낼 수 없다 */
    private String idOf(String key) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            digest.update(salt);
            byte[] hash = digest.digest(key.getBytes(StandardCharsets.US_ASCII));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(hash).substring(0, 10);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
