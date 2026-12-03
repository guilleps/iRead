package com.project.iread_back.mapper;

import com.project.iread_back.controller.response.OptionResponse;
import com.project.iread_back.controller.response.QuestionResponse;
import com.project.iread_back.controller.response.StoryAccessResponse;
import com.project.iread_back.controller.response.StoryResponse;
import com.project.iread_back.controller.response.StorySummaryResponse;
import com.project.iread_back.controller.response.StudentStoryResponse;
import com.project.iread_back.controller.response.VocabularyResponse;
import com.project.iread_back.entity.AnswerOption;
import com.project.iread_back.entity.Question;
import com.project.iread_back.entity.Story;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.time.Instant;

@Component
@RequiredArgsConstructor
public class StoryMapper {

    private final MediaMapper mediaMapper;

    public StoryResponse toResponse(Story story, Instant now) {
        return new StoryResponse(
                story.getId(),
                story.getTitle(),
                story.getAccessWord(),
                story.getMode(),
                mediaMapper.toResponse(story.getCoverMedia()),
                story.getDurationHours(),
                story.isActive(),
                story.isOpen(now),
                story.getStartedAt(),
                story.getClosesAt(),
                story.getCreatedAt(),
                story.getUpdatedAt(),
                story.getQuestions().stream().map(q -> toQuestion(q, true)).toList()
        );
    }

    public StorySummaryResponse toSummary(Story story, long studentCount, Instant now) {
        return new StorySummaryResponse(
                story.getId(),
                story.getTitle(),
                story.getAccessWord(),
                story.getMode(),
                mediaMapper.urlOf(story.getCoverMedia()),
                story.getDurationHours(),
                story.isActive(),
                story.isOpen(now),
                story.getClosesAt(),
                story.getQuestions().size(),
                studentCount,
                story.getCreatedAt()
        );
    }

    public StoryAccessResponse toAccess(Story story, boolean open) {
        return new StoryAccessResponse(
                story.getTitle(),
                story.getMode(),
                mediaMapper.urlOf(story.getCoverMedia()),
                story.getQuestions().size(),
                open,
                story.getClosesAt()
        );
    }

    /** Vista del estudiante: nunca incluye qué opción es la correcta. */
    public StudentStoryResponse toStudentView(Story story) {
        return new StudentStoryResponse(
                story.getTitle(),
                story.getMode(),
                mediaMapper.urlOf(story.getCoverMedia()),
                story.getClosesAt(),
                story.getQuestions().stream().map(q -> toQuestion(q, false)).toList()
        );
    }

    private QuestionResponse toQuestion(Question question, boolean revealAnswers) {
        return new QuestionResponse(
                question.getId(),
                question.getPosition(),
                question.getQuestionText(),
                mediaMapper.toResponse(question.getMedia()),
                question.getOptions().stream().map(o -> toOption(o, revealAnswers)).toList(),
                question.getVocabulary().stream()
                        .map(v -> new VocabularyResponse(v.getWord(), v.getMeaning()))
                        .toList()
        );
    }

    private static OptionResponse toOption(AnswerOption option, boolean revealAnswers) {
        return new OptionResponse(option.getId(), option.getText(), revealAnswers ? option.isCorrect() : null);
    }
}
