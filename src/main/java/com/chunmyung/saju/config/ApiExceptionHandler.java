package com.chunmyung.saju.config;

import com.chunmyung.saju.dto.ApiResponseDto;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

/** 잘못된 입력은 서버 오류(500)가 아니라 안내 문구가 담긴 응답으로 돌려준다 */
@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponseDto<Void>> handleBadInput(IllegalArgumentException e) {
        return fail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    /** 읽을 수 없는 JSON이나, 앞에서 걸러지지 않고 DB가 거절한 값 */
    @ExceptionHandler({HttpMessageNotReadableException.class, DataIntegrityViolationException.class})
    public ResponseEntity<ApiResponseDto<Void>> handleUnusableInput(Exception e) {
        return fail(HttpStatus.BAD_REQUEST, "빠졌거나 알맞지 않은 값이 있습니다. 다시 확인해 주세요.");
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<ApiResponseDto<Void>> handleStatus(ResponseStatusException e) {
        return fail(HttpStatus.valueOf(e.getStatusCode().value()), e.getReason());
    }

    private static ResponseEntity<ApiResponseDto<Void>> fail(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(ApiResponseDto.fail(message));
    }
}
