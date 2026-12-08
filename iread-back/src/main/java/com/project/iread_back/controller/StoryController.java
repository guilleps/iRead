package com.project.iread_back.controller;

import com.project.iread_back.controller.request.StartStoryRequest;
import com.project.iread_back.controller.request.StoryRequest;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;
import com.project.iread_back.controller.response.WaitingRoomResponse;
import com.project.iread_back.exception.InvalidRequestException;
import com.project.iread_back.security.CurrentTeacher;
import com.project.iread_back.service.StoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.time.DateTimeException;
import java.time.ZoneId;
import java.util.List;

/** Historias del docente autenticado. */
@RestController
@RequestMapping("/api/stories")
@RequiredArgsConstructor
@Tag(name = "Historias", description = "Creación, sesión y resultados de las historias del docente")
@ApiResponse(responseCode = "401", description = "Falta el token o no es válido")
public class StoryController {

    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final StoryService storyService;

    @Operation(summary = "Crear historia",
            description = "Entre 2 y 20 preguntas, cada una con 2 a 10 respuestas y exactamente una correcta. "
                    + "Las escenas deben coincidir con el modo (IMAGES → imágenes, VIDEOS → videos) y la "
                    + "portada debe ser una imagen. Se crea sin código: se genera al preparar la sesión "
                    + "(/access-code) o al iniciarla (/start).")
    @ApiResponse(responseCode = "201", description = "Historia creada")
    @ApiResponse(responseCode = "400", description = "Datos inválidos o archivos que no corresponden")
    @ApiResponse(responseCode = "404", description = "Algún archivo no existe o no es del docente")
    @PostMapping
    public ResponseEntity<StoryResponse> create(@CurrentTeacher Long teacherId,
                                                @Valid @RequestBody StoryRequest request) {
        StoryResponse created = storyService.create(teacherId, request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    @Operation(summary = "Listar mis historias",
            description = "De la más reciente a la más antigua. `waitingCount` = estudiantes en la sala de "
                    + "espera ahora mismo; `studentCount` = estudiantes que empezaron a responder.")
    @ApiResponse(responseCode = "200", description = "Historias del docente")
    @GetMapping
    public List<StorySummaryResponse> findAll(@CurrentTeacher Long teacherId) {
        return storyService.findAll(teacherId);
    }

    @Operation(summary = "Ver historia", description = "Contenido completo, incluidas las respuestas correctas.")
    @ApiResponse(responseCode = "200", description = "Historia")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @GetMapping("/{storyId}")
    public StoryResponse get(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.get(teacherId, storyId);
    }

    @Operation(summary = "Editar historia",
            description = "Reemplaza todo el contenido. Solo si está cerrada y aún no tiene respuestas de "
                    + "estudiantes. Los archivos que dejan de usarse se eliminan.")
    @ApiResponse(responseCode = "200", description = "Historia actualizada")
    @ApiResponse(responseCode = "400", description = "Datos inválidos")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @ApiResponse(responseCode = "409", description = "Está abierta o ya tiene respuestas")
    @PutMapping("/{storyId}")
    public StoryResponse update(@CurrentTeacher Long teacherId, @PathVariable Long storyId,
                                @Valid @RequestBody StoryRequest request) {
        return storyService.update(teacherId, storyId, request);
    }

    @Operation(summary = "Eliminar historia",
            description = "Elimina también las respuestas de los estudiantes y los archivos que solo ella usaba.")
    @ApiResponse(responseCode = "204", description = "Historia eliminada")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @DeleteMapping("/{storyId}")
    public ResponseEntity<Void> delete(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        storyService.delete(teacherId, storyId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Preparar sesión (nuevo código)",
            description = "Genera un código de acceso de 7 dígitos, único entre todas las historias. "
                    + "Desde ese momento los estudiantes pueden entrar a la sala de espera. Llamarlo otra "
                    + "vez cambia el código: quienes esperaban con el anterior tienen que volver a entrar.")
    @ApiResponse(responseCode = "200", description = "Historia con su nuevo código (status WAITING)")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @ApiResponse(responseCode = "409",
            description = "La historia está en curso o tiene resultados de una sesión anterior sin borrar")
    @PostMapping("/{storyId}/access-code")
    public StoryResponse prepareSession(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.prepareSession(teacherId, storyId);
    }

    @Operation(summary = "Iniciar historia",
            description = "La abre para los estudiantes durante `durationMinutes` o hasta `closesAt` "
                    + "(entre 5 minutos y 30 días). Si no había una sesión preparada genera el código. "
                    + "Si ya está abierta no cambia nada.")
    @ApiResponse(responseCode = "200", description = "Historia abierta")
    @ApiResponse(responseCode = "400", description = "Duración o fecha de cierre fuera de rango")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @ApiResponse(responseCode = "409", description = "Tiene resultados de una sesión anterior sin borrar")
    @PostMapping("/{storyId}/start")
    public StoryResponse start(@CurrentTeacher Long teacherId, @PathVariable Long storyId,
                               @Valid @RequestBody StartStoryRequest request) {
        return storyService.start(teacherId, storyId, request);
    }

    @Operation(summary = "Ver sala de espera",
            description = "Estudiantes que ingresaron su nombre y esperan a que la historia empiece "
                    + "(por orden de llegada). Pensado para consultarse cada pocos segundos.")
    @ApiResponse(responseCode = "200", description = "Estudiantes en la sala de espera")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @GetMapping("/{storyId}/waiting-room")
    public WaitingRoomResponse waitingRoom(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.waitingRoom(teacherId, storyId);
    }

    @Operation(summary = "Cerrar historia y ver resultados",
            description = "Los estudiantes ya no pueden entrar ni seguir respondiendo: a quienes no "
                    + "terminaron se les toma lo que alcanzaron a responder (lo demás queda vacío).")
    @ApiResponse(responseCode = "200", description = "Resultados de la historia")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @PostMapping("/{storyId}/close")
    public StoryResultsResponse close(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.close(teacherId, storyId);
    }

    @Operation(summary = "Ver resultados",
            description = "Puntaje de cada estudiante (escala 0–20), promedio y palabras más consultadas.")
    @ApiResponse(responseCode = "200", description = "Resultados de la historia")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @GetMapping("/{storyId}/results")
    public StoryResultsResponse results(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.results(teacherId, storyId);
    }

    @Operation(summary = "Exportar resultados a Excel",
            description = "Los mismos resultados en un archivo .xlsx: resumen de la clase y una fila por "
                    + "estudiante. Las fechas se escriben en `timeZone` (zona IANA, ej. America/Lima).")
    @ApiResponse(responseCode = "200", description = "Archivo de Excel")
    @ApiResponse(responseCode = "400", description = "Zona horaria no válida")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @GetMapping("/{storyId}/results/export")
    public ResponseEntity<byte[]> exportResults(@CurrentTeacher Long teacherId, @PathVariable Long storyId,
                                                @RequestParam(defaultValue = "UTC") String timeZone) {
        byte[] file = storyService.exportResults(teacherId, storyId, zone(timeZone));
        return ResponseEntity.ok()
                .contentType(XLSX)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("resultados.xlsx").build().toString())
                .body(file);
    }

    @Operation(summary = "Borrar resultados",
            description = "Borra las respuestas de las sesiones anteriores para iniciar una nueva con otra "
                    + "clase. Quienes esperan en la sala de espera actual se mantienen.")
    @ApiResponse(responseCode = "204", description = "Resultados borrados")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @ApiResponse(responseCode = "409", description = "La historia está en curso")
    @DeleteMapping("/{storyId}/results")
    public ResponseEntity<Void> clearResults(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        storyService.clearResults(teacherId, storyId);
        return ResponseEntity.noContent().build();
    }

    private static ZoneId zone(String timeZone) {
        try {
            return ZoneId.of(timeZone);
        } catch (DateTimeException e) {
            throw new InvalidRequestException("Zona horaria no válida: " + timeZone);
        }
    }
}
