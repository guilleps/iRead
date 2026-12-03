package com.project.iread_back.flow;

import com.project.iread_back.support.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.hasItems;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@IntegrationTest
class OpenApiIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Test
    void documentationIsPublicAndDescribesSecurity() throws Exception {
        mvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.components.securitySchemes.bearerAuth.scheme").value("bearer"))
                .andExpect(jsonPath("$.tags[*].name").value(hasItems(
                        "Autenticación", "Perfil del docente", "Archivos", "Historias", "Estudiantes")))
                // Los endpoints públicos no piden token
                .andExpect(jsonPath("$.paths['/api/auth/login'].post.security").isEmpty())
                .andExpect(jsonPath("$.paths['/api/student/access'].post.security").isEmpty())
                // El id del docente sale del token: no aparece como parámetro
                .andExpect(jsonPath("$.paths['/api/stories'].get.parameters").doesNotExist())
                .andExpect(jsonPath("$.paths['/api/auth/login'].post.responses['401'].content['application/problem+json']")
                        .exists());

        mvc.perform(get("/swagger-ui/index.html")).andExpect(status().isOk());
    }
}
