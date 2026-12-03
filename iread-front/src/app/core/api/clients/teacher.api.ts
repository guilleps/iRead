import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { TeacherProfile, TeacherProfileChanges } from '../../../shared/models/teacher.model';
import { API_CONFIG } from '../api.config';
import { TeacherResponse } from '../dto/teacher.dto';
import { toTeacherProfile, toTeacherProfileRequest } from '../mappers/teacher.mapper';

/** `/api/teachers/me` — perfil del docente autenticado. */
@Injectable({ providedIn: 'root' })
export class TeacherApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${inject(API_CONFIG).baseUrl}/teachers/me`;

  me(): Observable<TeacherProfile> {
    return this.http.get<TeacherResponse>(this.url).pipe(map(toTeacherProfile));
  }

  updateMe(changes: TeacherProfileChanges): Observable<TeacherProfile> {
    return this.http
      .put<TeacherResponse>(this.url, toTeacherProfileRequest(changes))
      .pipe(map(toTeacherProfile));
  }
}
