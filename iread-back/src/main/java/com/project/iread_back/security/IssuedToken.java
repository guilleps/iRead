package com.project.iread_back.security;

import java.time.Instant;

public record IssuedToken(String value, Instant expiresAt) {
}
