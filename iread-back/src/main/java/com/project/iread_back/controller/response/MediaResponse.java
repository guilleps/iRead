package com.project.iread_back.controller.response;

import com.project.iread_back.enumeration.MediaKind;

public record MediaResponse(Long id, MediaKind kind, String url, String mimeType, long sizeBytes) {
}
