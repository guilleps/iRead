package com.project.iread_back.controller;

import com.project.iread_back.controller.request.StoryRequest;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StoryResultsResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;
import com.project.iread_back.security.CurrentTeacher;
import com.project.iread_back.service.StoryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.List;

/** Historias del docente autenticado. */
@RestController
@RequestMapping("/api/stories")
@RequiredArgsConstructor
@Tag(name = "Historias", description = "Creación, sesión y resultados de las historias del docente")
@ApiResponse(responseCode = "401", description = "Falta el token o no es válido")
public class StoryController {

    private final StoryService storyService;

    @Operation(summary = "Crear historia",
            description = "Entre 2 y 20 preguntas, cada una con 2 a 10 respuestas y exactamente una correcta. "
                    + "Las escenas deben coincidir con el modo (IMAGES → imágenes, VIDEOS → videos) y la "
                    + "portada debe ser una imagen. Se crea cerrada; se abre con /start.")
    @ApiResponse(responseCode = "201", description = "Historia creada")
    @ApiResponse(responseCode = "400", description = "Datos inválidos o archivos que no corresponden")
    @ApiResponse(responseCode = "404", description = "Algún archivo no existe o no es del docente")
    @ApiResponse(responseCode = "409", description = "La palabra de acceso ya está en uso")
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

    @Operation(summary = "Listar mis historias", description = "De la más reciente a la más antigua.")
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
    @ApiResponse(responseCode = "409", description = "Está abierta, ya tiene respuestas o la palabra está en uso")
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

    @Operation(summary = "Iniciar historia",
            description = "La abre para los estudiantes durante `durationHours`. Si ya está abierta no cambia nada.")
    @ApiResponse(responseCode = "200", description = "Historia abierta")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @PostMapping("/{storyId}/start")
    public StoryResponse start(@CurrentTeacher Long teacherId, @PathVariable Long storyId) {
        return storyService.start(teacherId, storyId);
    }

    @Operation(summary = "Cerrar historia y ver resultados",
            description = "Los estudiantes ya no pueden entrar; quienes estaban respondiendo tienen 2 minutos "
                    + "para enviar sus respuestas.")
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
}
