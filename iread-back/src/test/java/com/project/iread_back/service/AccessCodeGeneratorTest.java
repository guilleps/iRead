package com.project.iread_back.service;

import com.project.iread_back.repository.StoryRepository;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class AccessCodeGeneratorTest {

    private final StoryRepository repository = mock(StoryRepository.class);
    private final AccessCodeGenerator generator = new AccessCodeGenerator(repository);

    @Test
    void generatesSevenDigitsWithoutLeadingZero() {
        for (int i = 0; i < 200; i++) {
            assertThat(generator.next()).matches("[1-9]\\d{6}");
        }
    }

    @Test
    void triesAgainWhenTheCodeIsAlreadyTaken() {
        when(repository.existsByAccessCode(anyString())).thenReturn(true, true, false);

        String code = generator.next();

        assertThat(code).hasSize(7);
        verify(repository, times(3)).existsByAccessCode(anyString());
    }

    @Test
    void failsInsteadOfLoopingForever() {
        when(repository.existsByAccessCode(anyString())).thenReturn(true);

        assertThatThrownBy(generator::next).isInstanceOf(IllegalStateException.class);
    }
}
