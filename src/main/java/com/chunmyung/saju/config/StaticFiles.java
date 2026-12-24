package com.chunmyung.saju.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.util.DigestUtils;
import org.springframework.web.servlet.resource.ResourceTransformer;
import org.springframework.web.servlet.resource.ResourceTransformerChain;
import org.springframework.web.servlet.resource.TransformedResource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

/**
 * 화면이 쓰는 js·css 주소 뒤에 내용에서 계산한 판 번호(?v=)를 붙인다.
 * 덕분에 브라우저가 파일을 오래 간직해도 되고, 새로 배포하면 번호가 바뀌어 곧바로 새 파일을 받는다.
 */
class StaticFiles implements ResourceTransformer {

    static final String LOCATION = "classpath:/static/";

    private final String version;

    StaticFiles() {
        try {
            StringBuilder digests = new StringBuilder();
            for (Resource file : new PathMatchingResourcePatternResolver().getResources(LOCATION + "**/*.*")) {
                digests.append(DigestUtils.md5DigestAsHex(file.getContentAsByteArray()));
            }
            version = DigestUtils.md5DigestAsHex(digests.toString().getBytes(StandardCharsets.UTF_8)).substring(0, 10);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    String version() {
        return version;
    }

    @Override
    public Resource transform(HttpServletRequest request, Resource resource, ResourceTransformerChain chain) throws IOException {
        Resource page = chain.transform(request, resource);
        if (page.getFilename() == null || !page.getFilename().endsWith(".html")) {
            return page;
        }
        String html = page.getContentAsString(StandardCharsets.UTF_8)
                .replaceAll("(src|href)=\"((js|css)/[^\"?]+)\"", "$1=\"$2?v=" + version + "\"");
        return new TransformedResource(page, html.getBytes(StandardCharsets.UTF_8));
    }
}
