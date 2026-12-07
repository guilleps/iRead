package com.project.iread_back.controller;

import com.project.iread_back.controller.request.AnswerSubmitRequest;
import com.project.iread_back.controller.request.AttemptJoinRequest;
import com.project.iread_back.controller.request.StoryAccessRequest;
import com.project.iread_back.controller.response.AttemptResultResponse;
import com.project.iread_back.controller.response.AttemptStartResponse;
import com.project.iread_back.controller.response.AttemptStatusResponse;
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
@Tag(name = "Estudiantes", description = "Acceso a una historia con su código de 7 dígitos (sin cuenta)")
@SecurityRequirements
public class StudentController {

    private final StudentService studentService;

    @Operation(summary = "Validar código",
            description = "Comprueba que la historia exista. Con `open = false` el docente aún no la inicia: "
                    + "el estudiante espera y vuelve a consultar hasta que se abra.")
    @ApiResponse(responseCode = "200", description = "Historia abierta o esperando a que el docente la inicie")
    @ApiResponse(responseCode = "404", description = "El código no corresponde a ninguna historia")
    @ApiResponse(responseCode = "410", description = "La historia ya cerró")
    @ApiResponse(responseCode = "429", description = "Demasiados códigos incorrectos desde esta IP; ver Retry-After")
    @PostMapping("/access")
    public StoryAccessResponse access(@Valid @RequestBody StoryAccessRequest request) {
        return studentService.access(request.accessCode());
    }

    @Operation(summary = "Entrar a la sala de espera",
            description = "Registra el nombre del estudiante (aunque el docente aún no inicie la historia) "
                    + "y devuelve el `attemptId`, con el que se envían las señales de vida, se piden las "
                    + "preguntas y se entregan las respuestas.")
    @ApiResponse(responseCode = "201", description = "Estudiante en la sala de espera")
    @ApiResponse(responseCode = "400", description = "Nombre inválido")
    @ApiResponse(responseCode = "404", description = "El código no corresponde a ninguna historia")
    @ApiResponse(responseCode = "409", description = "La historia ya tiene el máximo de estudiantes conectados")
    @ApiResponse(responseCode = "410", description = "La historia ya cerró")
    @ApiResponse(responseCode = "429", description = "Demasiados ingresos o códigos incorrectos desde esta IP; ver Retry-After")
    @PostMapping("/stories/{accessCode}/attempts")
    @ResponseStatus(HttpStatus.CREATED)
    public AttemptStatusResponse join(
            @Parameter(description = "Código de acceso (7 dígitos)") @PathVariable String accessCode,
            @Valid @RequestBody AttemptJoinRequest request) {
        return studentService.join(accessCode, request);
    }

    @Operation(summary = "Señal de vida",
            description = "La sala de espera la envía cada pocos segundos: mantiene al estudiante visible "
                    + "para el docente y responde con `open = true` cuando la historia ya empezó. Sin señales "
                    + "durante 15 s, el estudiante deja de figurar en la sala de espera.")
    @ApiResponse(responseCode = "200", description = "Estado de la participación")
    @ApiResponse(responseCode = "404", description = "No existe la historia o la participación")
    @ApiResponse(responseCode = "410", description = "La historia ya cerró")
    @PostMapping("/stories/{accessCode}/attempts/{attemptId}/heartbeat")
    public AttemptStatusResponse heartbeat(
            @Parameter(description = "Código de acceso (7 dígitos)") @PathVariable String accessCode,
            @Parameter(description = "Id devuelto al entrar") @PathVariable Long attemptId) {
        return studentService.heartbeat(accessCode, attemptId);
    }

    @Operation(summary = "Empezar a responder",
            description = "Devuelve la historia **sin** las respuestas correctas. Se puede repetir "
                    + "(ej. al recargar la página) sin perder la hora de inicio.")
    @ApiResponse(responseCode = "200", description = "Preguntas de la historia")
    @ApiResponse(responseCode = "404", description = "No existe la historia o la participación")
    @ApiResponse(responseCode = "409", description = "Las respuestas ya se enviaron")
    @ApiResponse(responseCode = "410", description = "La historia no está abierta")
    @PostMapping("/stories/{accessCode}/attempts/{attemptId}/start")
    public AttemptStartResponse start(
            @Parameter(description = "Código de acceso (7 dígitos)") @PathVariable String accessCode,
            @Parameter(description = "Id devuelto al entrar") @PathVariable Long attemptId) {
        return studentService.start(accessCode, attemptId);
    }

    @Operation(summary = "Responder una pregunta",
            description = "Se envía en cuanto el estudiante responde (o se le acaba el tiempo de la pregunta, "
                    + "con `optionId` null), así lo respondido queda guardado aunque la historia cierre o se "
                    + "pierda la conexión. Si la pregunta ya estaba respondida se conserva la primera respuesta.")
    @ApiResponse(responseCode = "204", description = "Respuesta guardada")
    @ApiResponse(responseCode = "400", description = "Pregunta o respuesta que no es de esta historia")
    @ApiResponse(responseCode = "404", description = "No existe la historia o la participación")
    @ApiResponse(responseCode = "409", description = "Aún no empezó o ya terminó")
    @ApiResponse(responseCode = "410", description = "La historia ya cerró: no se aceptan más respuestas")
    @PostMapping("/stories/{accessCode}/attempts/{attemptId}/answers")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void answer(
            @Parameter(description = "Código de acceso (7 dígitos)") @PathVariable String accessCode,
            @Parameter(description = "Id devuelto al entrar") @PathVariable Long attemptId,
            @Valid @RequestBody AnswerSubmitRequest request) {
        studentService.answer(accessCode, attemptId, request);
    }

    @Operation(summary = "Finalizar",
            description = "Calcula el puntaje (0–20) en el servidor con lo respondido: las preguntas sin "
                    + "responder quedan vacías y no suman. Funciona también después de que la historia cerró "
                    + "(para ver el resultado) y se puede repetir.")
    @ApiResponse(responseCode = "200", description = "Resultado del estudiante")
    @ApiResponse(responseCode = "404", description = "No existe la historia o la participación")
    @ApiResponse(responseCode = "409", description = "Aún no empezó")
    @PostMapping("/stories/{accessCode}/attempts/{attemptId}/finish")
    public AttemptResultResponse finish(
            @Parameter(description = "Código de acceso (7 dígitos)") @PathVariable String accessCode,
            @Parameter(description = "Id devuelto al entrar") @PathVariable Long attemptId) {
        return studentService.finish(accessCode, attemptId);
    }
}
