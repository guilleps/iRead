import {
  availabilityError,
  closingTime,
  formatClosing,
  formatMinutes,
  formatRemaining,
} from './availability';

describe('disponibilidad de la sesión', () => {
  const now = new Date(2026, 11, 4, 10, 0).getTime();

  it('calcula la hora de cierre por duración o por fecha', () => {
    expect(closingTime({ kind: 'duration', minutes: 45 }, now)).toEqual(
      new Date(2026, 11, 4, 10, 45),
    );
    const until = new Date(2026, 11, 6, 18, 0);
    expect(closingTime({ kind: 'until', closesAt: until }, now)).toBe(until);
  });

  it('exige entre 5 minutos y 30 días', () => {
    expect(availabilityError({ kind: 'duration', minutes: 4 }, now)).toContain('al menos 5');
    expect(availabilityError({ kind: 'duration', minutes: 5 }, now)).toBeNull();
    expect(
      availabilityError({ kind: 'until', closesAt: new Date(2027, 0, 4, 10, 1) }, now),
    ).toContain('30 días');
    expect(
      availabilityError({ kind: 'until', closesAt: new Date(2026, 11, 4, 9, 0) }, now),
    ).not.toBeNull();
  });

  it('describe el cierre de forma natural', () => {
    expect(formatClosing(new Date(2026, 11, 4, 15, 30), now)).toBe('hoy a las 15:30');
    expect(formatClosing(new Date(2026, 11, 5, 9, 0), now)).toBe('mañana a las 09:00');
    expect(formatClosing(new Date(2026, 11, 12, 8, 5), now)).toMatch(/^el .+12\/12 a las 08:05$/);
  });

  it('formatea duraciones', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(120)).toBe('2 h');
    expect(formatMinutes(90)).toBe('1 h 30 min');
    expect(formatRemaining(2 * 3_600_000 + 15 * 60_000)).toBe('2 h 15 min');
  });
});
