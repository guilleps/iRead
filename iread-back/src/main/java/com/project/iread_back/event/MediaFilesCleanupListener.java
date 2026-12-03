package com.project.iread_back.event;

import com.project.iread_back.storage.MediaStorage;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Borra los archivos físicos solo si la transacción se confirmó: si falla,
 * los registros vuelven atrás y los archivos siguen existiendo.
 */
@Component
@RequiredArgsConstructor
public class MediaFilesCleanupListener {

    private final MediaStorage mediaStorage;

    @TransactionalEventListener
    public void onMediaFilesDeleted(MediaFilesDeletedEvent event) {
        event.storageKeys().forEach(mediaStorage::delete);
    }
}
