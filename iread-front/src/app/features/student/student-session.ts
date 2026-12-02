import { Injectable, signal } from '@angular/core';

/**
 * Estado del estudiante durante una historia (solo en memoria del cliente).
 * Reemplaza la parte de estado de SharedService; sin llamadas HTTP.
 */
@Injectable({ providedIn: 'root' })
export class StudentSession {
  readonly accessWord = signal('');
  readonly name = signal('');
}
