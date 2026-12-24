package com.chunmyung.saju;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class SajuApplication {

    public static void main(String[] args) {
        SpringApplication.run(SajuApplication.class, args);
    }
}
