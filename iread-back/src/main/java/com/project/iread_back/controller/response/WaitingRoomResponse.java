package com.project.iread_back.controller.response;

import java.util.List;

/** Quiénes esperan a que el docente inicie la historia (por orden de llegada). */
public record WaitingRoomResponse(
        Long storyId,
        boolean open,
        int waitingCount,
        List<WaitingStudentResponse> students
) {
}
