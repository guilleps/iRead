package com.project.iread_back.service;

import com.project.iread_back.entity.Story;
import com.project.iread_back.repository.StoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.security.SecureRandom;

/**
 * Genera códigos de acceso numéricos de {@value Story#ACCESS_CODE_LENGTH} dígitos, al azar
 * (no se pueden adivinar a partir de otro) y únicos entre todas las historias.
 * La columna es UNIQUE: si dos sesiones obtuvieran el mismo código a la vez, la base lo rechaza.
 */
@Component
@RequiredArgsConstructor
public class AccessCodeGenerator {

    private static final int MIN = (int) Math.pow(10, Story.ACCESS_CODE_LENGTH - 1);
    private static final int RANGE = 9 * MIN;
    private static final int MAX_TRIES = 20;

    private final StoryRepository storyRepository;
    private final SecureRandom random = new SecureRandom();

    public String next() {
        for (int i = 0; i < MAX_TRIES; i++) {
            // Sin cero inicial: así se lee y se dicta igual que un número.
            String code = String.valueOf(MIN + random.nextInt(RANGE));
            if (!storyRepository.existsByAccessCode(code)) {
                return code;
            }
        }
        throw new IllegalStateException("No se pudo generar un código de acceso único");
    }
}
