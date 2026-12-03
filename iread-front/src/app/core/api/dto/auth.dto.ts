import { TeacherResponse } from './teacher.dto';

export interface RegisterRequest {
  name: string;
  surname: string;
  email: string;
  password: string;
  acceptTerms: boolean;
  newsletter: boolean;
}

export interface RegisterResponse {
  message: string;
  email: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface ConfirmAccountRequest {
  token: string;
}

export interface ResendConfirmationRequest {
  email: string;
}

export interface MessageResponse {
  message: string;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'Bearer';
  /** ISO-8601. */
  expiresAt: string;
  teacher: TeacherResponse;
}
