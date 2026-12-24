package com.chunmyung.saju.service;

import com.chunmyung.saju.entity.PlazaWishEntity;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/** 광장이 비어 보이지 않도록 처음 한 번만 걸어 두는 예시 소원 */
final class PlazaExamples {

    private PlazaExamples() {
    }

    static List<PlazaWishEntity> create() {
        List<PlazaWishEntity> list = new ArrayList<>();
        add(list, 101, "🌿 건강·장수", "어머니의 딸 김도반", 284, 22,
                "다음 주 어머니 큰 수술 무사히 잘 마치시고, 다시 환하게 웃으시며 온 가족 모여 따뜻한 밥상 함께할 수 있기를 간절히 기도합니다.");
        add(list, 102, "🎓 시험·합격", "새벽별 임용고시생", 196, 21,
                "3년 동안 준비한 중등 임용고시, 이번에는 반드시 합격하여 아이들에게 온기를 전하는 교사가 되고 싶습니다.");
        add(list, 103, "🏡 가족·화목", "두 아이의 가장", 153, 20,
                "우리 네 식구 아프지 않고 날마다 웃음꽃 피는 한 해가 되기를 소망합니다.");
        add(list, 104, "💰 재물·번창", "작은식당 사장님", 138, 20,
                "골목 작은 국밥집을 시작한 지 1년이 되었습니다. 찾아오시는 손님들 모두 따뜻한 한 끼에 위로받고 가게도 번창하길 기원합니다.");
        add(list, 105, "💖 애정·인연", "봄날을 기다리는 이", 119, 19,
                "서로의 아픔을 보듬어주고 사계절을 함께 걸어갈 따뜻하고 선한 인연을 만나고 싶습니다.");
        add(list, 106, "🕊️ 마음·평안", "밤하늘 나그네", 104, 19,
                "불안과 걱정을 내려놓고 오늘 밤은 깊은 잠을 잘 수 있기를, 내일의 나에게 조금 더 다정해질 수 있기를 바랍니다.");
        add(list, 107, "🎓 시험·합격", "간호학과 4학년", 95, 18,
                "국가고시 전원 합격하고 환자분들의 손을 따뜻하게 잡아주는 멋진 간호사가 되겠습니다!");
        add(list, 108, "🌿 건강·장수", "효자 손자", 88, 18,
                "할아버지 할머니 오래오래 건강하셔서 손주 결혼하는 모습까지 꼭 지켜봐 주세요.");
        add(list, 109, "💰 재물·번창", "청년 창업가 박도반", 79, 17,
                "밤낮으로 준비한 첫 서비스가 세상에 좋은 가치를 전하고 팀원들 모두 보람과 결실을 맺기를 바랍니다.");
        add(list, 110, "🏡 가족·화목", "예비 신부", 72, 17,
                "다가오는 달에 올리는 결혼식과 새로운 출발에 축복과 평안이 가득하기를 소원합니다.");
        add(list, 111, "🕊️ 마음·평안", "수험생 어머니", 67, 16,
                "그동안 애쓴 우리 아이가 결과에 상관없이 스스로를 자랑스러워하며 평안한 마음을 갖기를 기도합니다.");
        add(list, 112, "💖 애정·인연", "오랜 친구", 61, 16,
                "멀어진 소중한 인연과 다시 마음이 닿아 웃으며 안부를 나눌 수 있는 날이 오기를 바랍니다.");
        return list;
    }

    private static void add(List<PlazaWishEntity> list, long id, String category, String author, int cheers, int day, String text) {
        list.add(PlazaWishEntity.builder()
                .id(id).category(category).author(author).text(text).cheers(cheers).congratsCount(0)
                .createdAt(LocalDate.of(2026, 11, day).atTime(12, 0).minusMinutes(id))
                .build());
    }
}
