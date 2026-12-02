/**
 * Datos de ejemplo para la maqueta visual.
 * TODO: reemplazar por los services HTTP cuando se migre la lógica.
 */
import { QuizQuestion, Story, StudentResult } from '../models/story.model';

export const STORIES_MOCK: Story[] = [
  {
    id: 1,
    title: 'Risitos de Oro en el Bosque',
    accessWord: 'Arbolrojo',
    dateCreation: '2024-03-12',
    imgPreview: 'assets/default_image.webp',
    active: false,
  },
  {
    id: 2,
    title: 'El viaje de la tortuga',
    accessWord: 'Marazul',
    dateCreation: '2024-04-02',
    imgPreview: 'assets/default_image.webp',
    active: false,
  },
  {
    id: 3,
    title: 'Aventuras en la biblioteca',
    accessWord: 'Librosmagicos',
    dateCreation: '2024-02-20',
    imgPreview: 'assets/default_image.webp',
    active: false,
  },
];

const options = (texts: string[], correctIndex: number) =>
  texts.map((text, i) => ({ text, correct: i === correctIndex }));

export const QUIZ_MOCK: QuizQuestion[] = [
  {
    media: { kind: 'image', url: 'assets/default_image.webp' },
    questionText: '¿Dónde vivía la protagonista de la historia?',
    options: options(
      ['En una casa del bosque', 'En la ciudad', 'En una isla', 'En un castillo'],
      0,
    ),
    vocabulary: [{ word: 'Bosque', meaning: 'Sitio poblado de árboles y matas.' }],
  },
  {
    media: { kind: 'image', url: 'assets/default_image.webp' },
    questionText: '¿Qué encontró al entrar a la casa?',
    options: options(['Un perro', 'Tres platos de sopa', 'Un mapa', 'Una llave'], 1),
    vocabulary: [
      { word: 'Sopa', meaning: 'Comida líquida preparada con caldo.' },
      { word: 'Cuenco', meaning: 'Recipiente hondo y ancho.' },
    ],
  },
  {
    media: { kind: 'image', url: 'assets/default_image.webp' },
    questionText: '¿Por qué eligió la última silla?',
    options: options(
      ['Era la más bonita', 'Era la más alta', 'Era de su tamaño', 'Estaba rota'],
      2,
    ),
    vocabulary: [],
  },
  {
    media: { kind: 'image', url: 'assets/default_image.webp' },
    questionText: '¿Quiénes llegaron al final?',
    options: options(['Sus padres', 'Los tres osos', 'Un leñador', 'Sus amigos'], 1),
    vocabulary: [{ word: 'Leñador', meaning: 'Persona que corta leña.' }],
  },
  {
    media: { kind: 'image', url: 'assets/default_image.webp' },
    questionText: '¿Qué aprendió la protagonista?',
    options: options(
      ['A cocinar', 'A respetar lo ajeno', 'A correr rápido', 'A dormir temprano'],
      1,
    ),
    vocabulary: [{ word: 'Ajeno', meaning: 'Que pertenece a otra persona.' }],
  },
];

export const SESSION_RESULTS_MOCK: StudentResult[] = [
  {
    name: 'Andrea Vilela',
    score: 16,
    consultedWords: [
      { word: 'Bosque', count: 2 },
      { word: 'Ajeno', count: 1 },
    ],
  },
  { name: 'Luis Sánchez', score: 20, consultedWords: [] },
  { name: 'María Torres', score: 12, consultedWords: [{ word: 'Cuenco', count: 3 }] },
];
