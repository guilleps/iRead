package com.project.iread_back.enumeration;

/** Cómo se cuenta la historia: una imagen o un clip de video por pregunta. */
public enum StoryMode {
    IMAGES(MediaKind.IMAGE),
    VIDEOS(MediaKind.VIDEO);

    private final MediaKind mediaKind;

    StoryMode(MediaKind mediaKind) {
        this.mediaKind = mediaKind;
    }

    /** Tipo de archivo que acompaña a cada pregunta en este modo. */
    public MediaKind mediaKind() {
        return mediaKind;
    }
}
