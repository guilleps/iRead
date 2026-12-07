package com.project.iread_back.enumeration;

/** Momento de la sesión de una historia (se calcula, no se guarda). */
public enum StoryStatus {
    /** Nunca se preparó una sesión: aún no tiene código de acceso. */
    NOT_STARTED,
    /** Tiene código y los estudiantes pueden entrar a la sala de espera; el docente aún no la inicia. */
    WAITING,
    /** Iniciada y antes de su hora de cierre: los estudiantes responden. */
    OPEN,
    /** La sesión terminó (por tiempo o porque el docente la cerró). */
    CLOSED
}
