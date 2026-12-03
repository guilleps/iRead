package com.project.iread_back.controller;

import com.project.iread_back.controller.request.AttemptFinishRequest;
import com.project.iread_back.controller.request.AttemptStartRequest;
import com.project.iread_back.controller.request.StoryAccessRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;
import com.project.iread_back.service.StudentService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Endpoints públicos para los estudiantes. */
@RestController
@RequestMapping("/api/student")
@RequiredArgsConstructor
@Tag(name = "Estudiantes", description = "Acceso a una historia con su palabra de acceso (sin cuenta)")
@SecurityRequirements
public class StudentController {

    private final StudentService studentService;

    @Operation(summary = "Validar código",
            description = "Comprueba que la historia exista. Con `open = false` el docente aún no la inicia: "
                    + "el estudiante espera y vuelve a consultar hasta que se abra.")
    @ApiResponse(responseCode = "200", description = "Historia abierta o esperando a que el docente la inicie")
    @ApiResponse(responseCode = "404", description = "El código no corresponde a ninguna historia")
    @ApiResponse(responseCode = "410", description = "La historia ya cerró")
    @PostMapping("/access")
    public StoryAccessResponse access(@Valid @RequestBody StoryAccessRequest request) {
        return studentService.access(request.accessWord());
    }

    @Operation(summary = "Empezar a responder",
            description = "Registra el nombre del estudiante y devuelve la historia **sin** las respuestas "
                    + "correctas. Guarda el `attemptId` para enviar las respuestas.")
    @ApiResponse(responseCode = "201", description = "Participación registrada")
    @ApiResponse(responseCode = "400", description = "Nombre inválido")
    @ApiResponse(responseCode = "404", description = "El código no corresponde a ninguna historia")
    @ApiResponse(responseCode = "410", description = "La historia no está abierta")
    @PostMapping("/stories/{accessWord}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    public AttemptStartResponse startAttempt(
            @Parameter(description = "Palabra de acceso de la historia") @PathVariable String accessWord,
            @Valid @RequestBody AttemptStartRequest request) {
        return studentService.startAttempt(accessWord, request);
    }

    @Operation(summary = "Enviar respuestas",
            description = "Una respuesta por pregunta (`optionId` null o pregunta omitida = sin responder). "
                    + "El puntaje (0–20) lo calcula el servidor. Solo se puede enviar una vez.")
    @ApiResponse(responseCode = "200", description = "Resultado del estudiante")
    @ApiResponse(responseCode = "400", description = "Pregunta o respuesta que no es de esta historia")
    @ApiResponse(responseCode = "404", description = "No existe la historia o la participación")
    @ApiResponse(responseCode = "409", description = "Las respuestas ya se enviaron")
    @ApiResponse(responseCode = "410", description = "La historia cerró hace más de 2 minutos")
    @PostMapping("/stories/{accessWord}/attempts/{attemptId}/finish")
    public AttemptResultResponse finishAttempt(
            @Parameter(description = "Palabra de acceso de la historia") @PathVariable String accessWord,
            @Parameter(description = "Id devuelto al empezar") @PathVariable Long attemptId,
            @Valid @RequestBody AttemptFinishRequest request) {
        return studentService.finishAttempt(accessWord, attemptId, request);
    }
}
