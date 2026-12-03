package com.project.iread_back.config;

import com.project.iread_back.security.CurrentTeacher;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.ProblemDetail;

/**
 * Documentación de la API: /swagger-ui.html (interfaz) y /v3/api-docs (JSON).
 * Solo se publica en el perfil dev (ver application-dev.properties).
 */
@Configuration
public class OpenApiConfig {

    public static final String BEARER_AUTH = "bearerAuth";
    private static final String PROBLEM_SCHEMA = "ProblemDetail";
    private static final String PROBLEM_JSON = "application/problem+json";

    static {
        // El id del docente sale del token, no es un parámetro que el cliente envíe.
        SpringDocUtils.getConfig().addAnnotationsToIgnore(CurrentTeacher.class);
    }

    @Bean
    public OpenAPI ireadOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("iRead API")
                        .version("1.0.0")
                        .description("""
                                API de iRead: historias interactivas para evaluar la comprensión lectora.

                                **Docentes:** regístrate o inicia sesión en *Autenticación*, copia el \
                                `accessToken` y pulsa **Authorize**.
                                **Estudiantes:** los endpoints de *Estudiantes* son públicos.

                                Los errores siguen el formato RFC 9457 (`application/problem+json`).""")
                        .license(new License().name("MIT").url("https://choosealicense.com/licenses/mit/")))
                .components(new Components().addSecuritySchemes(BEARER_AUTH, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")
                        .description("Token obtenido en /api/auth/login o /api/auth/register")))
                // Por defecto todo exige token; los endpoints públicos lo anulan con @SecurityRequirements.
                .addSecurityItem(new SecurityRequirement().addList(BEARER_AUTH));
    }

    /** Todas las respuestas de error (4xx/5xx) documentan el cuerpo ProblemDetail. */
    @Bean
    public OpenApiCustomizer problemDetailResponses() {
        return openApi -> {
            ModelConverters.getInstance().read(ProblemDetail.class)
                    .forEach((name, schema) -> openApi.getComponents().addSchemas(name, schema));
            Content problem = new Content().addMediaType(PROBLEM_JSON,
                    new MediaType().schema(new Schema<>().$ref("#/components/schemas/" + PROBLEM_SCHEMA)));

            openApi.getPaths().values().forEach(path -> path.readOperations().forEach(operation ->
                    operation.getResponses().forEach((code, response) -> {
                        if (code.startsWith("4") || code.startsWith("5")) {
                            response.setContent(problem);
                        }
                    })));
        };
    }
}
