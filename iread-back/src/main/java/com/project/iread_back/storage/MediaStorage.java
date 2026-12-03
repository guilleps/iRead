package com.project.iread_back.storage;

import java.io.InputStream;

/**
 * Dónde se guardan físicamente los archivos. La implementación local puede
 * reemplazarse por un bucket (S3, Cloudinary, etc.) sin tocar los servicios.
 */
public interface MediaStorage {

    /** Guarda el contenido y devuelve su clave dentro del almacenamiento. */
    String store(InputStream content, String extension);

    /** URL pública con la que el frontend accede al archivo. */
    String publicUrl(String key);

    /** Borra el archivo; no falla si ya no existe. */
    void delete(String key);
}
