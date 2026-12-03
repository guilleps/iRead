/** Error del backend en formato RFC 9457 (`application/problem+json`). */
export interface ProblemDetail {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  /** Errores de validación por campo (`questions[0].options[1].text` → mensaje). */
  errors?: Record<string, string>;
}
