package com.project.iread_back.event;

import java.util.List;

/** Archivos cuyo registro se eliminó; se borran del almacenamiento tras el commit. */
public record MediaFilesDeletedEvent(List<String> storageKeys) {
}
