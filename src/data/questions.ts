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
 * Todas las alternativas mantienen extensión y nivel técnico equilibrados.
 * `correctIndex` es base 0 (0 = A, 1 = B, 2 = C, 3 = D).
 */
export const QUESTIONS: readonly Question[] = [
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
