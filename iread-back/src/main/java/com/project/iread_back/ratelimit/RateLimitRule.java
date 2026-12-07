package com.project.iread_back.ratelimit;

import org.springframework.http.HttpMethod;
import org.springframework.http.server.PathContainer;
import org.springframework.web.util.pattern.PathPattern;
import org.springframework.web.util.pattern.PathPatternParser;

/**
 * Un límite aplicado a un endpoint público.
 *
 * @param name    identifica el contador (una IP tiene un contador por regla)
 * @param counts  qué peticiones gastan el límite
 * @param message qué se le dice al usuario al bloquearlo (se completa con el tiempo de espera)
 */
public record RateLimitRule(String name, HttpMethod method, PathPattern path, Counts counts,
                            RateLimitProperties.Limit limit, String message) {

    public enum Counts {
        /** Toda petición gasta una unidad. */
        ALL,
        /**
         * Solo las rechazadas (4xx) gastan una unidad. Un aula entera que escribe bien el código
         * nunca se bloquea; un script que prueba códigos al azar, sí.
         */
        FAILURES
    }

    public static RateLimitRule of(String name, HttpMethod method, String path, Counts counts,
                                   RateLimitProperties.Limit limit, String message) {
        return new RateLimitRule(name, method, PathPatternParser.defaultInstance.parse(path), counts, limit, message);
    }

    public boolean matches(String method, String path) {
        return this.method.matches(method) && this.path.matches(PathContainer.parsePath(path));
    }
}
