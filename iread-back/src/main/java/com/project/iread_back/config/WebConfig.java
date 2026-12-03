package com.project.iread_back.config;

import com.project.iread_back.security.CurrentTeacherArgumentResolver;
import com.project.iread_back.storage.LocalMediaStorage;
import com.project.iread_back.storage.MediaStorageProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.List;
import java.util.Optional;

@Configuration
@RequiredArgsConstructor
@EnableConfigurationProperties({CorsProperties.class, MediaStorageProperties.class})
public class WebConfig implements WebMvcConfigurer {

    private final CorsProperties corsProperties;
    private final CurrentTeacherArgumentResolver currentTeacherArgumentResolver;
    /** Ausente si se usa otro almacenamiento (los archivos no los sirve este servidor). */
    private final Optional<LocalMediaStorage> localMediaStorage;

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        String[] origins = corsProperties.allowedOrigins().toArray(String[]::new);
        registry.addMapping("/api/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS")
                .allowedHeaders("Content-Type", "Authorization")
                .exposedHeaders("Location");
        registry.addMapping("/media/**")
                .allowedOrigins(origins)
                .allowedMethods("GET", "HEAD");
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        localMediaStorage.ifPresent(storage -> registry.addResourceHandler("/media/**")
                .addResourceLocations(storage.root().toUri().toString()));
    }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(currentTeacherArgumentResolver);
    }
}
