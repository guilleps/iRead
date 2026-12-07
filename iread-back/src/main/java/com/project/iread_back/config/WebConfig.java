package com.project.iread_back.config;

import com.project.iread_back.security.CurrentTeacherArgumentResolver;
import com.project.iread_back.storage.LocalMediaStorage;
import com.project.iread_back.storage.MediaStorageProperties;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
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

    /**
     * CORS de la API y de los archivos. Lo aplica la cadena de Spring Security (usa este bean por su
     * nombre), así también llevan las cabeceras las respuestas que no llegan a un controlador,
     * como un 401 o un 429 del rate limiting; si no, el navegador las vería como error de red.
     */
    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        List<String> origins = corsProperties.allowedOrigins();

        CorsConfiguration api = new CorsConfiguration();
        api.setAllowedOrigins(origins);
        api.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        api.setAllowedHeaders(List.of("Content-Type", "Authorization"));
        // Location: URL de lo creado · Retry-After: segundos a esperar tras un 429
        api.setExposedHeaders(List.of("Location", "Retry-After"));

        CorsConfiguration media = new CorsConfiguration();
        media.setAllowedOrigins(origins);
        media.setAllowedMethods(List.of("GET", "HEAD"));

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/api/**", api);
        source.registerCorsConfiguration("/media/**", media);
        return source;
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
