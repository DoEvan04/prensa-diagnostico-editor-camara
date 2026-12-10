import type { EditingProgram, Question } from '../types/quiz';

export const EDITING_PROGRAMS: readonly EditingProgram[] = [
  'CapCut',
  'Adobe Premiere Pro',
  'DaVinci Resolve',
  'Filmora',
  'Otro',
];

/**
 * Banco de preguntas. Las 9 objetivas suman 18 puntos y la abierta 2 puntos (total 20).
 * `correctIndex` es base 0 (0 = primera opción).
 */
export const QUESTIONS: readonly Question[] = [
  {
    id: 'q1',
    type: 'choice',
    topic: 'Formato',
    points: 2,
    prompt:
      'Si vas a grabar un video exclusivamente para TikTok, Instagram Reels o YouTube Shorts, ¿qué relación de aspecto debes usar?',
    options: ['Horizontal (16:9)', 'Vertical (9:16)', 'Cuadrado (1:1)', 'Panorámico (21:9)'],
    correctIndex: 1,
  },
  {
    id: 'q2',
    type: 'choice',
    topic: 'Composición',
    points: 2,
    prompt: '¿Qué es la "Regla de los Tercios" en grabación?',
    options: [
      'Grabar cada escena durante 3 segundos',
      'Dividir la pantalla en una cuadrícula de 3x3 y ubicar el sujeto principal en las intersecciones para lograr un encuadre equilibrado',
      'Usar siempre tres cámaras distintas para una entrevista',
      'Bajar el volumen de la música a un tercio de su capacidad',
    ],
    correctIndex: 1,
  },
  {
    id: 'q3',
    type: 'choice',
    topic: 'Sonido directo',
    points: 2,
    prompt:
      '¿Qué debes hacer antes de grabar una entrevista o evento en un lugar con ruido ambiental?',
    options: [
      'Alejar el micrófono o teléfono lo más posible de la persona que habla',
      'Grabar sin audio y poner solo música después',
      'Acercar el micrófono a la fuente de voz, buscar un espacio con menos eco y hacer una prueba rápida de sonido',
      'Subir el brillo de la cámara al máximo',
    ],
    correctIndex: 2,
  },
  {
    id: 'q4',
    type: 'choice',
    topic: 'Estabilización',
    points: 2,
    prompt:
      'Al grabar con un teléfono celular en movimiento (caminando), ¿cuál es la mejor práctica para evitar que el video salga muy movido?',
    options: [
      'Hacer zoom digital al máximo (5x o 10x)',
      'Sujetar el teléfono con ambas manos pegadas al cuerpo, caminar flexionando ligeramente las rodillas y activar la estabilización',
      'Grabar con la cámara frontal',
      'Mover la cámara rápidamente de izquierda a derecha',
    ],
    correctIndex: 1,
  },
  {
    id: 'q5',
    type: 'choice',
    topic: 'Planos de recurso',
    points: 2,
    prompt: 'En edición de video, ¿qué son los "B-Rolls" o planos de recurso?',
    options: [
      'Los errores o bloopers que se eliminan al final',
      'Tomas complementarias que ilustran lo que se narra o muestra para darle dinamismo al video',
      'Los efectos de sonido de explosiones o transiciones',
      'Los créditos finales del video',
    ],
    correctIndex: 1,
  },
  {
    id: 'q6',
    type: 'choice',
    topic: 'Terminología',
    points: 2,
    prompt: '¿Qué significan las siglas "SFX" en una línea de tiempo de edición?',
    options: [
      'Efectos de sonido (Sound Effects)',
      'Efectos visuales especiales (Visual Effects)',
      'Subtítulos automáticos',
      'Velocidad de fotogramas por segundo',
    ],
    correctIndex: 0,
  },
  {
    id: 'q7',
    type: 'choice',
    topic: 'Ritmo',
    points: 2,
    prompt:
      '¿Para qué sirve un "Jump Cut" (corte de salto) en videos dinámicos para redes sociales?',
    options: [
      'Para cambiar la música de fondo',
      'Para eliminar pausas, silencios o muletillas de una toma, manteniendo el ritmo rápido y la atención del espectador',
      'Para poner el video en blanco y negro',
      'Para exportar el archivo más rápido',
    ],
    correctIndex: 1,
  },
  {
    id: 'q8',
    type: 'choice',
    topic: 'Mezcla de audio',
    points: 2,
    prompt:
      'Si estás editando un video donde alguien habla y quieres poner música de fondo, ¿cómo debe configurarse el audio?',
    options: [
      'La música debe estar al 100% y la voz al 50%',
      'La voz debe escucharse clara y protagonista, mientras la música debe bajarse (por ejemplo, entre -18 dB y -25 dB) para no taparla',
      'Ambos audios deben estar al mismo volumen máximo',
      'No se debe usar música cuando alguien habla',
    ],
    correctIndex: 1,
  },
  {
    id: 'q9',
    type: 'choice',
    topic: 'Exportación',
    points: 2,
    prompt:
      '¿Cuál es la configuración de exportación estándar recomendada para subir un video nítido y fluido a redes sociales?',
    options: ['480p a 15 fps', '720p a 24 fps', '1080p (Full HD) a 30 o 60 fps', '4K a 12 fps'],
    correctIndex: 2,
  },
  {
    id: 'q10',
    type: 'open',
    topic: 'Criterio práctico',
    points: 2,
    prompt:
      'Imagina que tienes 10 minutos de grabación de un evento escolar y debes convertirlo en un Reel de 30 segundos. ¿Qué criterios usarías para decidir qué clips dejar y qué clips cortar?',
    placeholder:
      'Explica tu proceso: qué buscarías en los clips, qué descartarías y cómo armarías el ritmo del Reel…',
    minLength: 30,
    maxLength: 1500,
  },
];
