import { fromApiMediaKind, fromApiStoryMode, toApiMediaKind, toApiStoryMode } from './api-enums';

describe('api-enums', () => {
  it('convierte el modo de la historia en ambos sentidos', () => {
    expect(toApiStoryMode('images')).toBe('IMAGES');
    expect(toApiStoryMode('videos')).toBe('VIDEOS');
    expect(fromApiStoryMode('IMAGES')).toBe('images');
    expect(fromApiStoryMode('VIDEOS')).toBe('videos');
  });

  it('convierte el tipo de archivo en ambos sentidos', () => {
    expect(toApiMediaKind('image')).toBe('IMAGE');
    expect(fromApiMediaKind('VIDEO')).toBe('video');
  });

  it('falla con un valor que el frontend no conoce', () => {
    expect(() => fromApiStoryMode('AUDIO' as never)).toThrow('AUDIO');
  });
});
