import { TeacherProfile, TeacherProfileChanges } from '../../../shared/models/teacher.model';
import { TeacherProfileRequest, TeacherResponse } from '../dto/teacher.dto';

export const toTeacherProfile = (dto: TeacherResponse): TeacherProfile => ({
  id: dto.id,
  name: dto.name,
  surname: dto.surname,
  email: dto.email,
  institution: dto.institution ?? '',
  independent: dto.independent,
  photoUrl: dto.photoUrl,
  photoMediaId: dto.photoMediaId,
  newsletter: dto.newsletter,
});

export const toTeacherProfileRequest = (changes: TeacherProfileChanges): TeacherProfileRequest => ({
  name: changes.name.trim(),
  surname: changes.surname.trim(),
  // Si es independiente, la institución no aplica.
  institution: changes.independent ? null : changes.institution.trim() || null,
  independent: changes.independent,
  photoMediaId: changes.photoMediaId,
  newsletter: changes.newsletter,
});
