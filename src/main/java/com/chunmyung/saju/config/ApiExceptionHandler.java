package com.chunmyung.saju.config;

import com.chunmyung.saju.dto.ApiResponseDto;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    /** 잘못된 입력은 서버 오류(500)가 아니라 안내 문구가 담긴 400으로 응답 */
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<ApiResponseDto<Void>> handleBadInput(IllegalArgumentException e) {
        return ResponseEntity.badRequest().body(ApiResponseDto.fail(e.getMessage()));
    }
}
