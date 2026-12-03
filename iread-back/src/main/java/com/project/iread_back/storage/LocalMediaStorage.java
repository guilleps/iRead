package com.project.iread_back.storage;

import com.project.iread_back.exception.MediaStorageException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;

/** Guarda los archivos en disco (app.media.storage-dir) y los sirve en /media/**. */
@Slf4j
@Component
public class LocalMediaStorage implements MediaStorage {

    private final Path root;
    private final String publicUrl;

    public LocalMediaStorage(MediaStorageProperties properties) {
        this.root = properties.storageDir().toAbsolutePath().normalize();
        this.publicUrl = properties.publicUrl().replaceAll("/+$", "");
        try {
            Files.createDirectories(root);
        } catch (IOException e) {
            throw new MediaStorageException("No se pudo crear la carpeta " + root, e);
        }
    }

    @Override
    public String store(InputStream content, String extension) {
        String key = UUID.randomUUID() + "." + extension;
        try (content) {
            Files.copy(content, resolve(key));
            return key;
        } catch (IOException e) {
            throw new MediaStorageException("No se pudo guardar el archivo", e);
        }
    }

    @Override
    public String publicUrl(String key) {
        return publicUrl + "/" + key;
    }

    @Override
    public void delete(String key) {
        try {
            Files.deleteIfExists(resolve(key));
        } catch (IOException e) {
            log.warn("No se pudo borrar el archivo {}", key, e);
        }
    }

    public Path root() {
        return root;
    }

    /** Evita que una clave manipulada salga de la carpeta raíz. */
    private Path resolve(String key) {
        Path path = root.resolve(key).normalize();
        if (!path.startsWith(root)) {
            throw new IllegalArgumentException("Clave de archivo inválida: " + key);
        }
        return path;
    }
}
