import type { ApplicantRole, EditingProgram, InterviewInterest, Question } from '../types/quiz';

export const GRADES = ['1ro', '2do', '3ro', '4to'] as const;
export const SECTIONS = ['A', 'B', 'C', 'D'] as const;

export const ROLE_LABELS: Record<ApplicantRole, string> = {
  editor: 'Editor / Cámara',
  interviewer: 'Entrevistador',
};

export const EDITING_PROGRAMS: readonly EditingProgram[] = [
  'CapCut',
  'Adobe Premiere Pro',
  'DaVinci Resolve',
  'Filmora',
  'Otro',
];

export const INTERVIEW_INTERESTS: readonly InterviewInterest[] = [
  'Eventos y deportes',
  'Entrevistas y comunidad',
  'Redacción y guiones',
];

/**
 * Banco de preguntas para EDITOR / CÁMARA (9 objetivas × 2 pts = 18 + 1 abierta × 2 pts = 20).
 */
export const EDITOR_QUESTIONS: readonly Question[] = [
  {
    id: 'q1',
    type: 'choice',
    topic: 'Relación de aspecto',
    points: 2,
    prompt:
      'Al configurar la cámara o el proyecto para publicar un video nativo en TikTok, Reels o Shorts, ¿qué relación de aspecto corresponde usar?',
    options: [
      '16:9, porque permite encuadrar mejor la escena completa con márgenes laterales amplios.',
      '9:16, porque aprovecha el área vertical completa de pantalla sin recortes forzados.',
      '4:3, porque mantiene una proporción clásica equilibrada para pantallas compactas.',
      '21:9, porque ofrece mayor amplitud visual para escenas dinámicas en movimiento.',
    ],
    correctIndex: 1,
  },
  {
    id: 'q2',
    type: 'choice',
    topic: 'Regla de los tercios',
    points: 2,
    prompt:
      'En composición audiovisual, ¿en qué consiste aplicar correctamente la regla de los tercios al encuadrar una toma?',
    options: [
      'Dividir el cuadro en tres franjas horizontales iguales y centrar el rostro en la franja media.',
      'Repartir la duración de cada plano en tres tramos iguales antes de realizar el corte.',
      'Trazar dos líneas verticales y dos horizontales para situar el punto de interés en sus cruces.',
      'Separar el fondo, el sujeto y el primer plano en tres niveles de profundidad distintos.',
    ],
    correctIndex: 2,
  },
  {
    id: 'q3',
    type: 'choice',
    topic: 'Grabación de audio',
    points: 2,
    prompt:
      'Antes de grabar una entrevista o cobertura en un patio con ruido ambiental, ¿qué medida resulta más efectiva para proteger la voz?',
    options: [
      'Acercar el micrófono a quien habla y probar el nivel de entrada en el mismo entorno.',
      'Subir la ganancia del micrófono al máximo para capturar la voz por encima del ambiente.',
      'Alejar la cámara un par de metros para reducir el impacto directo de las ráfagas de aire.',
      'Desactivar el audio de cámara y confiar en la reducción de ruido automática al exportar.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q4',
    type: 'choice',
    topic: 'Cámara en movimiento',
    points: 2,
    prompt:
      'Si necesitas grabar un seguimiento caminando con un celular sin gimbal, ¿qué técnica ayuda más a controlar el temblor?',
    options: [
      'Activar el zoom óptico o digital cercano para aislar al sujeto del movimiento del fondo.',
      'Sujetar el equipo con ambas manos, flexionar levemente las rodillas y caminar con paso suave.',
      'Girar suavemente la muñeca en cada paso para compensar el rebote vertical del cuerpo.',
      'Grabar a baja tasa de cuadros para que el movimiento entre fotogramas se vea más pausado.',
    ],
    correctIndex: 1,
  },
  {
    id: 'q5',
    type: 'choice',
    topic: 'Planos B-Roll',
    points: 2,
    prompt:
      'Dentro de un montaje audiovisual, ¿qué función cumplen los planos B-roll respecto a la toma principal?',
    options: [
      'Aportan planos de apoyo o detalle que ilustran y dan contexto sin depender solo del plano base.',
      'Conservan las tomas descartadas por enfoque o encuadre para usarlas como relleno al final.',
      'Reemplazan por completo el audio original cuando hay cortes bruscos entre dos declaraciones.',
      'Funcionan como transiciones animadas entre secciones para marcar cambios de bloque temático.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q6',
    type: 'choice',
    topic: 'Siglas SFX',
    points: 2,
    prompt:
      'En el flujo de postproducción y mezcla de audio, ¿a qué corresponden las siglas SFX?',
    options: [
      'A los ajustes de ecualización y compresión aplicados sobre pistas de voz o música.',
      'A los efectos de sonido puntuales añadidos para reforzar acciones, golpes o transiciones.',
      'A los gráficos en movimiento y rótulos insertados sobre la línea de tiempo principal.',
      'A las plantillas de corrección cromática guardadas para repetir un mismo acabado visual.',
    ],
    correctIndex: 1,
  },
  {
    id: 'q7',
    type: 'choice',
    topic: 'Uso del jump cut',
    points: 2,
    prompt:
      'En edición ágil para redes sociales, ¿cuál es el propósito principal de aplicar un jump cut sobre una misma toma?',
    options: [
      'Suavizar un cambio brusco de iluminación entre dos clips grabados en distintos momentos.',
      'Recortar silencios, dudas o repeticiones de una misma toma para acelerar el ritmo narrativo.',
      'Pasar de un plano general a un primer plano manteniendo intacto el audio continuo.',
      'Evitar que se note un salto de eje cuando dos personas conversan frente a cámara.',
    ],
    correctIndex: 1,
  },
  {
    id: 'q8',
    type: 'choice',
    topic: 'Balance de audio',
    points: 2,
    prompt:
      'Al mezclar una pista de voz principal con música de fondo en un video editado, ¿cuál es el criterio correcto?',
    options: [
      'Mantener la voz inteligible al frente y atenuar la música por debajo para que acompañe sin invadir.',
      'Igualar ambos picos máximos en 0 dB para que el conjunto suene con mayor potencia general.',
      'Dejar la música en primer plano durante todo el clip y subir la voz solo en las frases clave.',
      'Aplicar un fundido de entrada y salida a la música sin modificar su volumen respecto a la voz.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q9',
    type: 'choice',
    topic: 'Exportación',
    points: 2,
    prompt:
      '¿Qué combinación de resolución y tasa de cuadros suele ser la más equilibrada para exportar un video estándar a redes sociales?',
    options: [
      '1080p a 30 o 60 fps, manteniendo nitidez suficiente y fluidez acorde al movimiento.',
      '720p a 15 fps, priorizando archivos livianos aunque el movimiento pierda continuidad visual.',
      '480p a 60 fps, compensando la baja resolución con una mayor frecuencia de actualización.',
      '4K a 12 fps, buscando máximo detalle estático a costa de una sensación entrecortada.',
    ],
    correctIndex: 0,
  },
  {
    id: 'q10',
    type: 'open',
    topic: 'Criterio práctico',
    points: 2,
    prompt:
      'Tienes 10 minutos de material bruto de un evento escolar y debes armar un video vertical de 30 segundos para redes. Explica qué criterios usarías para seleccionar los momentos que se quedan y descartar el resto.',
    placeholder:
      'Explica qué criterios aplicarías para elegir las mejores tomas, descartar material y construir el ritmo del video…',
    minLength: 30,
    maxLength: 1500,
  },
];

/**
 * Banco de preguntas para ENTREVISTADOR (ortografía, lenguaje y comunicación).
 * Posiciones de respuesta correcta distribuidas entre A, B, C y D.
 */
export const INTERVIEWER_QUESTIONS: readonly Question[] = [
  {
    id: 'iq1',
    type: 'choice',
    topic: 'Uso de la diéresis',
    points: 2,
    prompt:
      'En un guion o subtítulo de Prensa Estudiantil, ¿en qué grupo de palabras está aplicada correctamente la diéresis (ü)?',
    options: [
      'Pingüino, cigüeña, paragüero, desagüe y ambigüo.',
      'Pinguino, cigüeña, paragüero, desagüe y lingüística.',
      'Pingüino, cigüeña, paragüero, desagüe y antigüedad.',
      'Pingüino, cigüeña, paraguero, desagüe y bilingüe.',
    ],
    correctIndex: 2,
  },
  {
    id: 'iq2',
    type: 'choice',
    topic: 'Ortografía (s, c, z)',
    points: 2,
    prompt:
      'Para publicar el titular de una crónica escolar sin faltas ortográficas, ¿cuál de estas oraciones está escrita de forma totalmente correcta?',
    options: [
      'La escacez de información y la difución de noticias falsas generan confuciones perjudiciales.',
      'La escasez de información y la difusión de noticias falsas generan confusiones perjudiciales.',
      'La escasez de información y la difución de noticias falsas generan confusiones perjudiciales.',
      'La escasés de información y la difusión de noticias falsas generan confusiones perjudiciales.',
    ],
    correctIndex: 1,
  },
  {
    id: 'iq3',
    type: 'choice',
    topic: 'Tildación diacrítica',
    points: 2,
    prompt:
      'Al redactar los créditos y el guion de una entrevista escolar, ¿qué frase emplea correctamente la tilde diacrítica?',
    options: [
      'Se que el dará su opinión, pero aun no sabemos que tema elegirá para el cierre.',
      'Sé que el dará su opinión, pero aún no sabemos que tema elegirá para el cierre.',
      'Se que él dará su opinión, pero aun no sabemos qué tema elegirá para el cierre.',
      'Sé que él dará su opinión, pero aún no sabemos qué tema elegirá para el cierre.',
    ],
    correctIndex: 3,
  },
  {
    id: 'iq4',
    type: 'choice',
    topic: 'Uso de mayúsculas',
    points: 2,
    prompt:
      'Según las normas ortográficas vigentes de la RAE para titulares y créditos, ¿qué enunciado usa correctamente las mayúsculas y minúsculas?',
    options: [
      'El equipo de Prensa Estudiantil entrevistó al director durante las Olimpiadas Escolares.',
      'El equipo de prensa estudiantil entrevistó al Director durante las olimpiadas escolares.',
      'El equipo de Prensa Estudiantil entrevistó al Director durante las Olimpiadas escolares.',
      'El equipo de Prensa estudiantil entrevistó al director durante las olimpiadas Escolares.',
    ],
    correctIndex: 0,
  },
  {
    id: 'iq5',
    type: 'choice',
    topic: 'Puntuación e interrogación',
    points: 2,
    prompt:
      'Al escribir las preguntas de una pauta para redes sociales, ¿cuál de estas opciones respeta la normativa ortográfica del español?',
    options: [
      'Y tú, que cambiarías en el colegio si tuvieras la oportunidad de hacerlo?',
      '¿Y tú qué cambiarías en el colegio, si tuvieras la oportunidad de hacerlo?.',
      'Y tú, ¿qué cambiarías en el colegio si tuvieras la oportunidad de hacerlo?',
      'Y tú ¿qué cambiarías en el colegio si tuvieras la oportunidad de hacerlo?.',
    ],
    correctIndex: 2,
  },
  {
    id: 'iq6',
    type: 'choice',
    topic: 'Homófonos y precisión',
    points: 2,
    prompt:
      'En el texto que acompaña un video informativo, ¿qué oración presenta una ortografía impecable?',
    options: [
      'Vamos haber qué opinan los estudiantes sobre el echo de ampliar los talleres culturales.',
      'Vamos a ver qué opinan los estudiantes sobre el hecho de ampliar los talleres culturales.',
      'Vamos a ver que opinan los estudiantes sobre el echo de ampliar los talleres culturales.',
      'Vamos a haber qué opinan los estudiantes sobre el hecho de ampliar los talleres culturales.',
    ],
    correctIndex: 1,
  },
  {
    id: 'iq7',
    type: 'choice',
    topic: 'Formulación de preguntas',
    points: 2,
    prompt:
      'Durante una cobertura rápida en el patio del colegio, ¿qué característica hace más efectiva una pregunta de entrevista?',
    options: [
      'Ser cerrada de respuesta breve para confirmar datos rápidos sin extender la grabación.',
      'Incluir dos o tres consultas seguidas en una sola intervención para ahorrar tiempo en cámara.',
      'Emplear un lenguaje técnico complejo que demuestre preparación formal frente al entrevistado.',
      'Ser breve, abierta y centrada en una sola idea para que el entrevistado se explaye con naturalidad.',
    ],
    correctIndex: 3,
  },
  {
    id: 'iq8',
    type: 'choice',
    topic: 'Escucha activa',
    points: 2,
    prompt:
      'Si un compañero responde de forma muy corta o general durante una entrevista, ¿cuál es la acción comunicativa más adecuada?',
    options: [
      'Formular una repregunta directa basada en lo que acaba de mencionar para que profundice su idea.',
      'Pasar de inmediato a la siguiente pregunta de la hoja para respetar el orden del guion.',
      'Completar su respuesta con tus propias palabras para dar contexto rápido a la audiencia.',
      'Repetir exactamente la misma pregunta inicial esperando que reformule su comentario.',
    ],
    correctIndex: 0,
  },
  {
    id: 'iq9',
    type: 'choice',
    topic: 'Presencia en cámara',
    points: 2,
    prompt:
      'Al presentar una crónica breve de 60 segundos frente a cámara, ¿qué criterio garantiza mayor claridad comunicativa?',
    options: [
      'Leer de corrido la libreta de apuntes para asegurar que no se omita ningún dato del evento.',
      'Hablar a máxima velocidad desde el primer segundo para incluir la mayor cantidad de detalles.',
      'Estructurar inicio, desarrollo y cierre con vocalización clara y contacto visual con el lente.',
      'Mantener un tono uniforme y neutro sin pausas para evitar cortes innecesarios en edición.',
    ],
    correctIndex: 2,
  },
  {
    id: 'iq10',
    type: 'open',
    topic: 'Redacción y criterio',
    points: 2,
    prompt:
      'Imagina que debes cubrir una feria de ciencias en el colegio y entrevistar a un estudiante tímido. Escribe un párrafo breve (3 a 4 líneas, cuidando tildes, signos de puntuación y mayúsculas) explicando cómo iniciarías la conversación para darle confianza y qué primera pregunta abierta le harías.',
    placeholder:
      'Redacta un párrafo de 3 a 4 líneas cuidando ortografía, puntuación y la pregunta abierta inicial…',
    minLength: 40,
    maxLength: 1500,
  },
];

/** Alias por compatibilidad con módulos existentes. */
export const QUESTIONS: readonly Question[] = EDITOR_QUESTIONS;

export function getQuestionsForRole(role: ApplicantRole = 'editor'): readonly Question[] {
  return role === 'interviewer' ? INTERVIEWER_QUESTIONS : EDITOR_QUESTIONS;
}
