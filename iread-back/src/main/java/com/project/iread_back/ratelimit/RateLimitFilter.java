package com.project.iread_back.ratelimit;

import com.project.iread_back.exception.TooManyRequestsException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Optional;

/**
 * Aplica las {@link RateLimitRule} antes de llegar al controlador. Al superar un límite responde
 * 429 con Retry-After y el mismo formato de error (problem+json) que el resto de la API.
 *
 * Va después de Spring Security para que la respuesta 429 ya lleve las cabeceras CORS
 * (si no, el navegador la vería como un error de red).
 */
public class RateLimitFilter extends OncePerRequestFilter {

    private final List<RateLimitRule> rules;
    private final RateLimiter limiter;
    private final String clientIpHeader;
    private final HandlerExceptionResolver resolver;

    public RateLimitFilter(List<RateLimitRule> rules, RateLimiter limiter, String clientIpHeader,
                           HandlerExceptionResolver resolver) {
        this.rules = List.copyOf(rules);
        this.limiter = limiter;
        this.clientIpHeader = clientIpHeader;
        this.resolver = resolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        List<RateLimitRule> matching = rules.stream()
                .filter(rule -> rule.matches(request.getMethod(), path))
                .toList();
        if (matching.isEmpty()) {
            chain.doFilter(request, response);
            return;
        }

        String clientIp = clientIp(request);
        for (RateLimitRule rule : matching) {
            Optional<Duration> wait = rule.counts() == RateLimitRule.Counts.ALL
                    ? limiter.tryConsume(rule, clientIp)
                    : limiter.blockedFor(rule, clientIp);
            if (wait.isPresent()) {
                reject(request, response, rule, wait.get());
                return;
            }
        }

        chain.doFilter(request, response);

        if (isFailure(response.getStatus())) {
            matching.stream()
                    .filter(rule -> rule.counts() == RateLimitRule.Counts.FAILURES)
                    .forEach(rule -> limiter.recordFailure(rule, clientIp));
        }
    }

    /** Errores del cliente (código inexistente, contraseña incorrecta...). Un 429 no vuelve a contar. */
    private static boolean isFailure(int status) {
        return status >= 400 && status < 500 && status != HttpStatus.TOO_MANY_REQUESTS.value();
    }

    /**
     * Con la estrategia de cabeceras forwarded activa, getRemoteAddr() ya es la IP del cliente
     * según X-Forwarded-For. Si el hosting ofrece una cabecera propia y confiable, se usa esa.
     */
    private String clientIp(HttpServletRequest request) {
        if (StringUtils.hasText(clientIpHeader)) {
            String header = request.getHeader(clientIpHeader);
            if (StringUtils.hasText(header)) {
                return header.split(",")[0].trim();
            }
        }
        return request.getRemoteAddr();
    }

    private void reject(HttpServletRequest request, HttpServletResponse response, RateLimitRule rule,
                        Duration wait) {
        String message = rule.message() + " Espera " + TooManyRequestsException.describe(wait)
                + " antes de volver a intentarlo.";
        resolver.resolveException(request, response, null, new TooManyRequestsException(message, wait));
    }
}
