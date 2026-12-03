import { StoryResponse } from '../dto/story.dto';
import { toStory, toStoryRequest } from './story.mapper';

const response: StoryResponse = {
  id: 7,
  title: 'El zorro',
  accessWord: 'zorro-luna',
  mode: 'VIDEOS',
  cover: { id: 1, kind: 'IMAGE', url: '/media/1.png', mimeType: 'image/png', sizeBytes: 10 },
  durationHours: 6,
  active: false,
  open: false,
  startedAt: null,
  closesAt: null,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  questions: [
    {
      id: 20,
      position: 1,
      questionText: 'Segunda',
      media: null,
      options: [{ id: 21, text: 'C', correct: true }],
      vocabulary: [],
    },
    {
      id: 10,
      position: 0,
      questionText: 'Primera',
      media: { id: 2, kind: 'VIDEO', url: '/media/2.mp4', mimeType: 'video/mp4', sizeBytes: 9 },
      options: [
        { id: 11, text: 'A', correct: false },
        { id: 12, text: 'B', correct: true },
      ],
      vocabulary: [{ word: 'zorro', meaning: 'Animal' }],
    },
  ],
};

describe('story.mapper', () => {
  it('convierte la respuesta del backend al modelo de la UI', () => {
    const story = toStory(response);
    expect(story.mode).toBe('videos');
    expect(story.cover).toEqual({ id: 1, kind: 'image', url: '/media/1.png' });
    // Ordenadas por posición, con medios y opciones del dominio
    expect(story.questions.map((q) => q.questionText)).toEqual(['Primera', 'Segunda']);
    expect(story.questions[0].media).toEqual({ id: 2, kind: 'video', url: '/media/2.mp4' });
    expect(story.questions[0].options[1]).toEqual({ id: 12, text: 'B', correct: true });
  });

  it('arma la petición con ids de archivos, textos limpios y sin ayudas vacías', () => {
    const story = toStory(response);
    const request = toStoryRequest({
      title: '  El zorro ',
      accessWord: ' zorro-luna ',
      mode: story.mode,
      cover: null,
      durationHours: 6,
      questions: [
        {
          ...story.questions[0],
          questionText: ' Primera ',
          vocabulary: [
            { word: 'zorro', meaning: 'Animal' },
            { word: ' ', meaning: '' },
          ],
        },
      ],
    });
    expect(request).toEqual({
      title: 'El zorro',
      accessWord: 'zorro-luna',
      mode: 'VIDEOS',
      coverMediaId: null,
      durationHours: 6,
      questions: [
        {
          questionText: 'Primera',
          mediaId: 2,
          options: [
            { text: 'A', correct: false },
            { text: 'B', correct: true },
          ],
          vocabulary: [{ word: 'zorro', meaning: 'Animal' }],
        },
      ],
    });
  });
});
