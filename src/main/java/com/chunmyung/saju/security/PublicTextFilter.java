package com.chunmyung.saju.security;

import java.text.Normalizer;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * 모두에게 보이는 글(소원, 이름, 이루어진 소식)에 홈페이지 주소·연락처·광고·욕설이 있으면 받지 않는다.
 * 평범한 소원이 막히지 않는 것이 먼저라서, 멀쩡한 말에도 들어가는 낱말은 넣지 않거나 예외를 둔다.
 * (丙申을 읽은 병신년, 시발점, 날씨발표, 고양이 새끼, 도박 사이트를 끊게 해 달라는 소원 등)
 */
public final class PublicTextFilter {

    private static final Pattern CONTACT_OR_AD = anyOf(
            "https?:", "www\\.", "\\bt\\.me\\b", "\\w@\\w",
            "[a-z0-9-]{2,}\\.(com|net|org|kr|co|io|me|info|biz|xyz|shop|site|online|store|link|ly|gg|tv|cc|to|club|top|app|live|vip|bet)\\b",
            "(?<!\\d)01[016789][-. )]*\\d{3,4}[-. ]*\\d{4}(?!\\d)",
            "(?<!\\d)0(2|[3-6]\\d|70)[-. )]+\\d{3,4}[-. ]+\\d{4}(?!\\d)",
            "(카톡|카카오톡|텔레그램|텔레|오픈\\s*채팅)\\s*(아이디|id\\b|문의|검색|@|:)",
            "(카지노|바카라|토토|슬롯)\\s*(주소|총판|추천|가입)", "꽁머니", "(추천인|가입)\\s*코드",
            "출장\\s*(안마|마사지|샵)", "조건\\s*만남");

    private static final Pattern SWEARING = anyOf(
            "(?<![가-힣])시(발(?!점|역|전|택시|자동차)|팔|빨)", "(아|야|와|개|이런|에이|진짜)시발(?![가-힣])",
            "(?<![저날글솜가음맵홀])씨발", "씨[0-9*^~!@#.,_-]{1,2}발", "시[1i]발", "씨팔", "씨빨", "쓰발", "ㅅㅂ", "ㅆㅂ",
            "병신(?!\\s*(정유|[년월일시생대(]))", "ㅂㅅ", "ㅄ", "지랄", "ㅈㄹ", "좆", "존나",
            "개새끼", "개색기", "개세끼", "씹새", "씹년", "씹창", "쌍년", "쌍놈", "썅", "미친\\s*(놈|년|새끼)",
            "(?<![가-힣])(이|그|저|야)\\s?새끼(?!\\s*(손|발|고양이|강아지))", "새끼야",
            "(?<![가-힣])니\\s?[애에]미", "느금마", "엠창", "창녀", "(?<!유니)섹스", "야동(?!동|리|초)",
            "fuck", "bitch", "asshole", "\\bshit\\b");

    private PublicTextFilter() {
    }

    public static void check(String... texts) {
        for (String text : texts) {
            String plain = unify(text).replaceAll("\\p{Cf}", "").toLowerCase(Locale.ROOT); // 저장은 적은 그대로 한다
            if (CONTACT_OR_AD.matcher(plain).find()) {
                throw new IllegalArgumentException("홈페이지 주소나 연락처, 광고는 광장에 걸 수 없습니다. 그 부분을 빼고 다시 적어 주세요.");
            }
            if (SWEARING.matcher(plain).find()) {
                throw new IllegalArgumentException("다른 분들도 함께 읽는 곳이라 거친 말은 걸 수 없습니다. 고운 말로 바꿔 적어 주세요.");
            }
        }
    }

    private static Pattern anyOf(String... expressions) {
        return Pattern.compile(unify(String.join("|", expressions)));
    }

    /** 전각 문자(ｗｗｗ)를 보통 글자로 고친다. 이때 낱자(ㅅㅂ)의 문자 번호도 바뀌므로 찾는 말도 똑같이 고쳐 둔다 */
    private static String unify(String text) {
        return Normalizer.normalize(text, Normalizer.Form.NFKC);
    }
}
