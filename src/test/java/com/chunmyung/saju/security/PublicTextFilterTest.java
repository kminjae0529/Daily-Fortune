package com.chunmyung.saju.security;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;

class PublicTextFilterTest {

    @ParameterizedTest
    @ValueSource(strings = {
            "http://spam.example 싸게 팝니다", "www.casino777.com 가입하세요", "ｗｗｗ．casino．com", "놀러오세요 abc-shop.co.kr",
            "t.me/adultroom", "문의 010-1234-5678", "연락주세요 010 1234 5678", "01012345678 급전", "대출상담 02-123-4567",
            "me@mail.com 으로 연락", "카톡 아이디 abcd", "텔레그램 문의 주세요", "안전한 바카라 추천", "토토 총판 모집", "꽁머니 드려요", "출장 마사지",
            "시발", "ㅅ ㅂ 말고 ㅅㅂ", "아 시발 짜증나", "씨발놈", "씨1발", "시1발", "씨\u200B발", "ㅅㅂ", "병신 새끼", "이 병신아", "지랄하네", "존나 싫다",
            "개새끼", "미친놈아", "이 새끼 망해라", "fuck you", "FUCK",
    })
    void advertisementsAndSwearingAreRejected(String text) {
        assertThrows(IllegalArgumentException.class, () -> PublicTextFilter.check(text), text);
    }

    /** 평범한 소원이 막히면 안 된다. 거친 말과 글자가 겹치는 낱말들이다 */
    @ParameterizedTest
    @ValueSource(strings = {
            "2026 병오년에는 건강하게 해주세요", "병신년에 태어난 아버지가 완쾌하시길", "병신일주인 제가 합격하게 해주세요", "병신(丙申) 일주",
            "이번 달이 다시 시작의 시발점이 되길", "시발역에서 종점까지 무사히", "날씨발표를 앞둔 기상캐스터 합격", "한글씨발달 센터 합격", "다시발송된 서류가 잘 도착하길",
            "우리 집 새끼 고양이가 건강하게 해주세요", "새끼손가락이 빨리 낫게", "이 새끼손가락이 낫길", "강아지 새끼 다섯 마리 모두 건강하길",
            "번개같이 빠르게 회복하길", "밥을 꼭꼭 씹어 드시고 건강하세요", "도박 사이트를 끊게 해주세요", "대출금을 올해 다 갚게 해주세요",
            "토익 990.5점", "3.5kg 아기가 태어났어요", "2026.12.24 합격 발표", "수능 1등급 1.0", "a.k.a 합격이", "취업 합격 D-10",
            "졸라맨 그리던 아들이 화가가 되길", "보자기 가게가 잘되게", "유니섹스 옷 가게가 번창하길", "야동초등학교 입학 축하", "할머니 010 번호를 잊지 않게",
            "Mr. Kim 합격", "Smart Farm 창업 성공", "shiitake 버섯 농사 풍년", "ㅋㅋㅋ 합격 가즈아 ㅎㅎ", "ㅂㅈㄷㄱ 연습 끝에 타자왕",
    })
    void ordinaryWishesAreAccepted(String text) {
        assertDoesNotThrow(() -> PublicTextFilter.check(text), text);
    }
}
