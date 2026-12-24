package com.chunmyung.saju.service;

import com.chunmyung.saju.dto.*;
import com.chunmyung.saju.entity.*;
import com.chunmyung.saju.repository.*;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class SajuService {

    private static final int SAJU_REPORT_PRICE = 500;
    private static final int MAX_LONG_TEXT = 5000;
    private static final int MAX_SINSALS = 50;

    private final UserRepository userRepository;
    private final SajuRecordRepository sajuRecordRepository;
    private final DailyFortuneRepository dailyFortuneRepository;
    private final CompatibilityRepository compatibilityRepository;
    private final TarotRepository tarotRepository;
    private final PaymentRepository paymentRepository;
    private final SajuJdbcRepository sajuJdbcRepository;

    /**
     * 사용자 정보 조회 또는 신규 등록 (Upsert 로직)
     */
    @Transactional
    public UserEntity findOrCreateUser(String name, String gender, String birthType,
                                      Integer year, Integer month, Integer day,
                                      Integer hour, Integer minute,
                                      Boolean isTimeUnknown, Boolean timeCorrectionApplied) {
        validatePerson(name, gender, year, month, day);
        return userRepository.findFirstByNameAndBirthYearAndBirthMonthAndBirthDayOrderByIdAsc(name, year, month, day)
                .map(existingUser -> {
                    existingUser.setGender(gender);
                    existingUser.setBirthType(birthType != null ? birthType : "SOLAR");
                    // isTimeUnknown == null: 시간 정보가 없는 요청(운세·궁합 저장)이므로 이미 저장된 출생시간을 지우지 않는다
                    if (isTimeUnknown == null) {
                        return existingUser;
                    }
                    existingUser.setBirthHour(hour);
                    existingUser.setBirthMinute(minute);
                    existingUser.setIsTimeUnknown(isTimeUnknown);
                    existingUser.setTimeCorrectionApplied(timeCorrectionApplied == null || timeCorrectionApplied);
                    return existingUser;
                })
                .orElseGet(() -> {
                    UserEntity newUser = UserEntity.builder()
                            .name(name)
                            .gender(gender)
                            .birthType(birthType != null ? birthType : "SOLAR")
                            .birthYear(year)
                            .birthMonth(month)
                            .birthDay(day)
                            .birthHour(hour)
                            .birthMinute(minute)
                            .isTimeUnknown(isTimeUnknown == null || isTimeUnknown)
                            .timeCorrectionApplied(timeCorrectionApplied == null || timeCorrectionApplied)
                            .build();
                    return userRepository.save(newUser);
                });
    }

    /**
     * 사주팔자 분석 결과 DB 저장 (사주원장, 오행분석, 신살들 엔티티 연관관계 매핑)
     */
    @Transactional
    public Long saveSajuRecord(SajuSaveRequestDto req, String ownerKey) {
        UserEntity user = findOrCreateUser(
                req.getName(), req.getGender(), req.getBirthType(),
                req.getBirthYear(), req.getBirthMonth(), req.getBirthDay(),
                req.getBirthHour(), req.getBirthMinute(),
                req.getIsTimeUnknown(), req.getTimeCorrectionApplied()
        );

        // 1. 사주 원장 엔티티 생성
        SajuRecordEntity sajuRecord = SajuRecordEntity.builder()
                .user(user)
                .ownerKey(ownerKey)
                .yearCheongan(required("년주 천간", req.getYearCheongan(), 10))
                .yearJiji(required("년주 지지", req.getYearJiji(), 10))
                .monthCheongan(required("월주 천간", req.getMonthCheongan(), 10))
                .monthJiji(required("월주 지지", req.getMonthJiji(), 10))
                .dayCheongan(required("일주 천간", req.getDayCheongan(), 10))
                .dayJiji(required("일주 지지", req.getDayJiji(), 10))
                .timeCheongan(optional("시주 천간", req.getTimeCheongan(), 10))
                .timeJiji(optional("시주 지지", req.getTimeJiji(), 10))
                .dayMaster(required("일간", req.getDayMaster(), 10))
                .iljuName(fit(required("일주 이름", req.getIljuName(), MAX_LONG_TEXT), 20))
                .zodiacAnimal(fit(required("수호동물", req.getZodiacAnimal(), MAX_LONG_TEXT), 20))
                .iljuDescription(optional("일주 풀이", req.getIljuDescription(), MAX_LONG_TEXT))
                .build();

        // 2. 오행 밸런스 엔티티 연관관계 설정
        if (req.getWoodRatio() != null) {
            FiveElementsEntity fiveElements = FiveElementsEntity.builder()
                    .sajuRecord(sajuRecord)
                    .woodRatio(ratio("목", req.getWoodRatio()))
                    .fireRatio(ratio("화", req.getFireRatio()))
                    .earthRatio(ratio("토", req.getEarthRatio()))
                    .metalRatio(ratio("금", req.getMetalRatio()))
                    .waterRatio(ratio("수", req.getWaterRatio()))
                    .dominantElement(req.getDominantElement() != null ? fit(req.getDominantElement(), 20) : "-")
                    .deficientElement(req.getDeficientElement() != null ? fit(req.getDeficientElement(), 20) : "-")
                    .strengthStatus(req.getStrengthStatus() != null ? fit(req.getStrengthStatus(), 30) : "중화")
                    .yongsin(req.getYongsin() != null ? fit(req.getYongsin(), 30) : "-")
                    .analysisText(optional("용신 풀이", req.getAnalysisText(), MAX_LONG_TEXT))
                    .build();
            sajuRecord.setFiveElements(fiveElements);
        }

        // 3. 신살 목록 연관관계 설정
        if (req.getSinsals() != null && !req.getSinsals().isEmpty()) {
            if (req.getSinsals().size() > MAX_SINSALS || req.getSinsals().contains(null)) {
                throw new IllegalArgumentException("신살 목록이 올바르지 않습니다.");
            }
            List<SinsalEntity> sinsalEntities = new ArrayList<>();
            for (SajuSaveRequestDto.SinsalDto sDto : req.getSinsals()) {
                SinsalEntity sinsal = SinsalEntity.builder()
                        .sajuRecord(sajuRecord)
                        .pillarType(sDto.getPillarType() != null ? fit(sDto.getPillarType(), 20) : "GENERAL")
                        .sinsalName(required("신살 이름", sDto.getSinsalName(), 50))
                        .sinsalType(sDto.getSinsalType() != null ? fit(sDto.getSinsalType(), 20) : "NEUTRAL")
                        .description(required("신살 풀이", sDto.getDescription(), MAX_LONG_TEXT))
                        .build();
                sinsalEntities.add(sinsal);
            }
            sajuRecord.setSinsals(sinsalEntities);
        }

        return sajuRecordRepository.save(sajuRecord).getId();
    }

    /**
     * 일일 운세 저장
     */
    @Transactional
    public Long saveDailyFortune(DailyFortuneSaveRequestDto req, String ownerKey) {
        UserEntity user = findOrCreateUser(
                req.getName(), req.getGender(), "SOLAR",
                req.getBirthYear(), req.getBirthMonth(), req.getBirthDay(),
                null, null, null, null
        );

        LocalDate date = req.getFortuneDate() != null ? req.getFortuneDate() : LocalDate.now();

        DailyFortuneEntity fortune = dailyFortuneRepository
                .findFirstByUserIdAndFortuneDateAndOwnerKeyOrderByIdAsc(user.getId(), date, ownerKey)
                .orElseGet(() -> DailyFortuneEntity.builder()
                        .user(user)
                        .ownerKey(ownerKey)
                        .fortuneDate(date)
                        .build());

        fortune.setTodayGapja(required("오늘의 일진", req.getTodayGapja(), 20));
        fortune.setTotalScore(score("총운", req.getTotalScore()));
        fortune.setWealthScore(score("재물운", req.getWealthScore()));
        fortune.setLoveScore(score("애정운", req.getLoveScore()));
        fortune.setCareerScore(score("직업운", req.getCareerScore()));
        fortune.setHealthScore(score("건강운", req.getHealthScore()));
        fortune.setLuckyColor(fit(required("행운의 색", req.getLuckyColor(), MAX_LONG_TEXT), 30));
        fortune.setLuckyNumber(fit(required("행운의 숫자", req.getLuckyNumber(), MAX_LONG_TEXT), 20));
        fortune.setLuckyDirection(fit(required("행운의 방향", req.getLuckyDirection(), MAX_LONG_TEXT), 30));
        fortune.setOverallAdvice(required("총평", req.getOverallAdvice(), MAX_LONG_TEXT));

        DailyFortuneEntity saved = dailyFortuneRepository.save(fortune);
        return saved.getId();
    }

    /**
     * 궁합 기록 저장
     */
    @Transactional
    public Long saveCompatibility(CompatibilitySaveRequestDto req, String ownerKey) {
        UserEntity user1 = findOrCreateUser(
                req.getUser1Name(), req.getUser1Gender(), "SOLAR",
                req.getUser1BirthYear(), req.getUser1BirthMonth(), req.getUser1BirthDay(),
                null, null, null, null
        );

        UserEntity user2 = findOrCreateUser(
                req.getUser2Name(), req.getUser2Gender(), "SOLAR",
                req.getUser2BirthYear(), req.getUser2BirthMonth(), req.getUser2BirthDay(),
                null, null, null, null
        );

        CompatibilityEntity compat = CompatibilityEntity.builder()
                .user1(user1)
                .user2(user2)
                .ownerKey(ownerKey)
                .score(score("궁합", req.getScore()))
                .grade(fit(required("궁합 등급", req.getGrade(), MAX_LONG_TEXT), 30))
                .cheonganHarmony(optional("천간 풀이", req.getCheonganHarmony(), MAX_LONG_TEXT))
                .jijiHarmony(optional("지지 풀이", req.getJijiHarmony(), MAX_LONG_TEXT))
                .relationshipAdvice(required("궁합 조언", req.getRelationshipAdvice(), MAX_LONG_TEXT))
                .build();

        return compatibilityRepository.save(compat).getId();
    }

    /**
     * 타로 점괘 저장
     */
    @Transactional
    public Long saveTarotReading(TarotSaveRequestDto req, String ownerKey) {
        UserEntity user = null;
        if (req.getUserId() != null) {
            user = userRepository.findById(req.getUserId()).orElse(null);
        }

        Integer cardNumber = req.getCardNumber();
        if (cardNumber == null || cardNumber < 0 || cardNumber > 77) {
            throw new IllegalArgumentException("카드 번호가 올바르지 않습니다.");
        }

        TarotEntity tarot = TarotEntity.builder()
                .user(user)
                .ownerKey(ownerKey)
                .cardNumber(cardNumber)
                .cardNameKr(required("카드 이름", req.getCardNameKr(), 50))
                .cardNameEn(required("카드 영문 이름", req.getCardNameEn(), 50))
                .isReversed(Boolean.TRUE.equals(req.getIsReversed()))
                .keyword(required("카드 열쇳말", req.getKeyword(), 100))
                .interpretation(required("카드 풀이", req.getInterpretation(), MAX_LONG_TEXT))
                .advice(required("카드 조언", req.getAdvice(), MAX_LONG_TEXT))
                .build();

        return tarotRepository.save(tarot).getId();
    }

    /**
     * JDBC 직접 쿼리 실행: 최근 사주 분석 기록 및 통계 조회
     */
    public List<Map<String, Object>> getRecentSajuListViaJdbc(String ownerKey, int limit) {
        return sajuJdbcRepository.findRecentSajuHistory(ownerKey, clampLimit(limit));
    }

    /**
     * JDBC 연결 상태 진단
     */
    public boolean testJdbcConnection() {
        return sajuJdbcRepository.checkJdbcConnection();
    }

    /**
     * 유료 사주 리포트 500원 간편결제 (토스페이 / 카카오페이 / 네이버페이) 승인 및 DB 저장
     */
    @Transactional
    public PaymentResponseDto processPayment(PaymentRequestDto req) {
        String name = (req.getName() != null && !req.getName().isBlank()) ? req.getName() : "사용자";
        String gender = (req.getGender() != null && !req.getGender().isBlank()) ? req.getGender() : "M";
        Integer year = req.getBirthYear() != null ? req.getBirthYear() : 1996;
        Integer month = req.getBirthMonth() != null ? req.getBirthMonth() : 5;
        Integer day = req.getBirthDay() != null ? req.getBirthDay() : 15;

        UserEntity user = findOrCreateUser(name, gender, "SOLAR", year, month, day, null, null, null, null);

        SajuRecordEntity sajuRecord = null;
        if (req.getSajuRecordId() != null) {
            sajuRecord = sajuRecordRepository.findById(req.getSajuRecordId()).orElse(null);
        } else {
            List<SajuRecordEntity> records = sajuRecordRepository.findByUserIdOrderByCreatedAtDesc(user.getId());
            if (!records.isEmpty()) {
                sajuRecord = records.get(0);
            }
        }

        String method = req.getPaymentMethod() != null ? req.getPaymentMethod().toUpperCase() : "TOSS_PAY";
        if (!method.equals("TOSS_PAY") && !method.equals("KAKAO_PAY") && !method.equals("NAVER_PAY")) {
            method = "TOSS_PAY";
        }

        long ts = System.currentTimeMillis();
        String datePart = LocalDate.now().toString().replace("-", "");
        String randomTail = String.valueOf(ts % 1000000);
        String merchantUid = "ORD-" + datePart + "-" + randomTail;
        String pgPrefix = method.replace("_PAY", "");
        String pgTid = pgPrefix + "_TID_" + ts;

        int amount = SAJU_REPORT_PRICE; // 금액은 클라이언트 값을 믿지 않고 서버가 결정한다
        String productType = req.getProductType() != null ? req.getProductType() : "SAJU_FULL_REPORT";
        String productName = req.getProductName() != null ? req.getProductName() : "월등재(月燈齋) 정통 사주팔자 · 대운 · 심층 리포트 열람권";

        PaymentEntity payment = PaymentEntity.builder()
                .user(user)
                .sajuRecord(sajuRecord)
                .merchantUid(merchantUid)
                .productType(productType)
                .productName(productName)
                .paymentMethod(method)
                .amount(amount)
                .paymentStatus("PAID")
                .pgTid(pgTid)
                .build();

        PaymentEntity saved = paymentRepository.save(payment);
        log.info("==> [결제 승인 완료] 수단={}, 금액={}원, 주문번호={}", method, amount, merchantUid);

        return toPaymentResponseDto(saved);
    }

    /**
     * 해당 사용자의 500원 사주 리포트 결제 완료 여부 조회 (재열람 보장)
     */
    public PaymentResponseDto getLatestPaidPayment(String name, Integer year, Integer month, Integer day) {
        return userRepository.findFirstByNameAndBirthYearAndBirthMonthAndBirthDayOrderByIdAsc(name, year, month, day)
                .flatMap(u -> paymentRepository.findFirstByUserIdAndPaymentStatusOrderByPaidAtDesc(u.getId(), "PAID"))
                .map(this::toPaymentResponseDto)
                .orElse(null);
    }

    /**
     * 최근 결제 내역 조회 (JDBC JOIN 쿼리)
     */
    public List<Map<String, Object>> getRecentPaymentHistoryViaJdbc(int limit) {
        return sajuJdbcRepository.findRecentPayments(clampLimit(limit));
    }

    private PaymentResponseDto toPaymentResponseDto(PaymentEntity entity) {
        String methodKr = switch (entity.getPaymentMethod()) {
            case "KAKAO_PAY" -> "카카오페이";
            case "NAVER_PAY" -> "네이버페이";
            default -> "토스페이";
        };
        return PaymentResponseDto.builder()
                .paymentId(entity.getId())
                .userId(entity.getUser().getId())
                .userName(entity.getUser().getName())
                .merchantUid(entity.getMerchantUid())
                .productType(entity.getProductType())
                .productName(entity.getProductName())
                .paymentMethod(entity.getPaymentMethod())
                .paymentMethodKr(methodKr)
                .amount(entity.getAmount())
                .paymentStatus(entity.getPaymentStatus())
                .pgTid(entity.getPgTid())
                .paidAt(entity.getPaidAt())
                .build();
    }

    private static void validatePerson(String name, String gender, Integer year, Integer month, Integer day) {
        if (name == null || name.isBlank() || name.length() > 50) {
            throw new IllegalArgumentException("이름은 1~50자로 입력해주세요.");
        }
        if (!"M".equals(gender) && !"F".equals(gender)) {
            throw new IllegalArgumentException("성별 값이 올바르지 않습니다.");
        }
        if (year == null || month == null || day == null) {
            throw new IllegalArgumentException("생년월일을 입력해주세요.");
        }
        try {
            LocalDate.of(year, month, day);
        } catch (DateTimeException e) {
            throw new IllegalArgumentException("존재하지 않는 생년월일입니다.");
        }
    }

    private static int clampLimit(int limit) {
        return Math.max(1, Math.min(50, limit));
    }

    /** 꼭 있어야 하는 글. 비었거나 너무 길면 저장하지 않고 알려준다 */
    private static String required(String label, String value, int maxLength) {
        if (value == null || value.isBlank()) {
            throw new IllegalArgumentException(label + " 값이 비어 있습니다.");
        }
        return optional(label, value, maxLength);
    }

    private static String optional(String label, String value, int maxLength) {
        if (value != null && value.length() > maxLength) {
            throw new IllegalArgumentException(label + " 값이 너무 깁니다. (" + maxLength + "자까지)");
        }
        return value;
    }

    private static int score(String label, Integer value) {
        if (value == null || value < 0 || value > 100) {
            throw new IllegalArgumentException(label + " 점수는 0~100 사이여야 합니다.");
        }
        return value;
    }

    private static BigDecimal ratio(String label, BigDecimal value) {
        if (value == null || value.signum() < 0 || value.compareTo(BigDecimal.valueOf(100)) > 0) {
            throw new IllegalArgumentException(label + " 비율은 0~100 사이여야 합니다.");
        }
        return value;
    }

    /** 표시용 문구가 컬럼 길이를 넘어 저장 전체가 실패하지 않도록 자른다 */
    private static String fit(String value, int maxLength) {
        return value != null && value.length() > maxLength ? value.substring(0, maxLength) : value;
    }
}
