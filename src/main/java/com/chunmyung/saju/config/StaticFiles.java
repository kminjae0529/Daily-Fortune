package com.chunmyung.saju.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpHeaders;
import org.springframework.util.DigestUtils;
import org.springframework.web.servlet.resource.HttpResource;
import org.springframework.web.servlet.resource.ResourceTransformer;
import org.springframework.web.servlet.resource.ResourceTransformerChain;
import org.springframework.web.servlet.resource.TransformedResource;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;

/**
 * 화면이 쓰는 js·css 주소 뒤에 내용에서 계산한 판 번호(?v=)를 붙인다.
 * 덕분에 브라우저가 파일을 오래 간직해도 되고, 새로 배포하면 번호가 바뀌어 곧바로 새 파일을 받는다.
 * 이미 열려 있던 화면은 js/site_version.js가 ETag의 판 번호를 보고 새 화면으로 바꾼다.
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

    /**
     * 주소의 판 번호가 이 서버의 것과 다르면 브라우저가 그 파일을 간직하지 않게 한다.
     * 배포가 바뀌는 잠깐 동안에는 새 화면이 부른 파일에 예전 서버가 답할 수 있는데, 그것이 1년 동안 남으면 새로 고쳐도 예전 화면이 나온다.
     */
    Resource keepOnlyMatching(HttpServletRequest request, Resource resource, ResourceTransformerChain chain) throws IOException {
        Resource file = chain.transform(request, resource);
        return version.equals(request.getParameter("v")) ? file : new PassingFile(file);
    }

    private static class PassingFile extends TransformedResource implements HttpResource {

        PassingFile(Resource file) throws IOException {
            super(file, file.getContentAsByteArray());
        }

        @Override
        public HttpHeaders getResponseHeaders() {
            HttpHeaders headers = new HttpHeaders();
            headers.setCacheControl(CacheControl.noStore());
            return headers;
        }
    }
}
