package com.project.iread_back.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.nio.file.Path;

/**
 * app.media.storage-dir: carpeta donde se guardan los archivos.
 * app.media.public-url: URL base con la que se sirven (termina en /media).
 */
@ConfigurationProperties(prefix = "app.media")
public record MediaStorageProperties(Path storageDir, String publicUrl) {
}
