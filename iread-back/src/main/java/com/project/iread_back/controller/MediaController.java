package com.project.iread_back.controller;

import com.project.iread_back.controller.response.MediaResponse;
import com.project.iread_back.security.CurrentTeacher;
import com.project.iread_back.service.MediaService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.Parameter;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** Subida de imágenes y videos; se sirven luego en /media/**. */
@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
@Tag(name = "Archivos", description = "Imágenes y videos que el docente usa en sus historias")
@ApiResponse(responseCode = "401", description = "Falta el token o no es válido")
public class MediaController {

    private final MediaService mediaService;

    @Operation(summary = "Subir imagen o video",
            description = "Formatos: JPG, PNG, WEBP, GIF, MP4, WEBM y MOV (máx. 500 MB). "
                    + "Devuelve el `id` para usarlo como portada o escena de una pregunta, y la `url` pública.")
    @ApiResponse(responseCode = "201", description = "Archivo guardado")
    @ApiResponse(responseCode = "400", description = "Archivo vacío o formato no permitido")
    @ApiResponse(responseCode = "413", description = "El archivo supera los 500 MB")
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MediaResponse> upload(@CurrentTeacher Long teacherId,
                                                @Parameter(description = "Imagen o video")
                                                @RequestPart("file") MultipartFile file) {
        return ResponseEntity.status(HttpStatus.CREATED).body(mediaService.upload(teacherId, file));
    }

    @Operation(summary = "Descartar un archivo",
            description = "Para archivos subidos que no se llegaron a usar (por ejemplo, al salir del editor "
                    + "sin guardar). Los que usa una historia se borran solos al editarla o eliminarla.")
    @ApiResponse(responseCode = "204", description = "Archivo eliminado")
    @ApiResponse(responseCode = "404", description = "No existe o no es del docente")
    @ApiResponse(responseCode = "409", description = "Una historia usa el archivo")
    @DeleteMapping("/{mediaId}")
    public ResponseEntity<Void> delete(@CurrentTeacher Long teacherId, @PathVariable Long mediaId) {
        mediaService.delete(teacherId, mediaId);
        return ResponseEntity.noContent().build();
    }
}
