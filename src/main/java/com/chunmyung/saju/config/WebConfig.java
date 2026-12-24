package com.chunmyung.saju.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;

@Configuration
public class WebConfig implements WebMvcConfigurer {

    @Value("${chunmyung.cors.allowed-origins:http://localhost:8085}")
    private String allowedOrigins;

    @Value("${chunmyung.features.account-enabled:false}")
    private boolean accountEnabled;

    @Value("${chunmyung.features.payment-enabled:false}")
    private boolean paymentEnabled;

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new FeatureGateInterceptor(accountEnabled)).addPathPatterns("/api/auth/**", "/api/admin/**");
        registry.addInterceptor(new FeatureGateInterceptor(paymentEnabled)).addPathPatterns("/api/payment/**");
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] patterns = Arrays.stream(allowedOrigins.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toArray(String[]::new);

        registry.addMapping("/**")
                .allowedOriginPatterns(patterns.length > 0 ? patterns : new String[]{"http://localhost:8085"})
                .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
                .allowedHeaders("*")
                .allowCredentials(true);
    }

    /** js·css는 주소에 판 번호가 붙으므로 1년, 그림은 일주일 간직하게 하고 화면(html)은 열 때마다 바뀌었는지 묻게 한다 */
    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        StaticFiles files = new StaticFiles();
        for (String folder : List.of("js/", "css/")) {
            serve(registry, files, folder, CacheControl.maxAge(Duration.ofDays(365)).cachePublic().immutable(), "/" + folder + "**");
        }
        serve(registry, files, "", CacheControl.maxAge(Duration.ofDays(7)).cachePublic(), "/*.png", "/*.svg", "/*.ico");
        serve(registry, files, "", CacheControl.noCache(), "/**").resourceChain(true).addTransformer(files);
    }

    private static ResourceHandlerRegistration serve(ResourceHandlerRegistry registry, StaticFiles files, String folder,
                                                     CacheControl cache, String... paths) {
        // 파일의 수정 시각은 빌드하는 곳에 따라 늘 같을 수 있어, 바뀌었는지는 내용으로 만든 판 번호로만 가린다
        return registry.addResourceHandler(paths)
                .addResourceLocations(StaticFiles.LOCATION + folder)
                .setCacheControl(cache)
                .setUseLastModified(false)
                .setEtagGenerator(file -> "W/\"" + files.version() + "\"");
    }
}
