/**
 * Registro centralizado de imágenes y recursos visuales.
 *
 * Cada imagen remota de Unsplash incluye un `fallback` local en `public/images/`
 * para garantizar que jamás aparezca una imagen rota (ni siquiera sin conexión).
 */
import prensaLogo from './logos/prensa.png';
import schoolLogo from './logos/fya17.png';

export interface MediaImage {
  src: string;
  alt: string;
  /** Ruta local de respaldo si falla la carga remota. */
  fallback?: string;
  /** Etiqueta técnica breve para el pie técnico (sin revelar respuestas). */
  credit?: string;
}

export interface MediaConfig {
  logos: {
    prensa: MediaImage | null;
    school: MediaImage | null;
  };
  /** Fotografía editorial del estudio integrada en el pase de prensa. */
  cover: MediaImage | null;
  /** Recursos visuales de apoyo por pregunta ('q1' a 'q10'). */
  questions: Partial<Record<string, MediaImage>>;
}

const base = import.meta.env.BASE_URL;

export const MEDIA: MediaConfig = {
  logos: {
    prensa: {
      src: prensaLogo,
      alt: 'Logo de Prensa Estudiantil',
    },
    school: {
      src: schoolLogo,
      alt: 'Logo de Fe y Alegría 17',
    },
  },
  cover: {
    src: `${base}images/studio-cover.jpg`,
    fallback: `${base}images/studio-cover.svg`,
    alt: 'Cámara de video con micrófono direccional sobre mesa de prensa audiovisual',
  },
  questions: {
    q1: {
      src: `${base}images/q1-aspect-ratio.svg`,
      alt: 'Comparativa visual de relaciones de aspecto 16:9, 9:16, 1:1 y 21:9',
      credit: 'DIAGRAMA · FORMATOS DE ENCUADRE',
    },
    q2: {
      src: `${base}images/q2-thirds.svg`,
      alt: 'Visor de cámara con cuadrícula de composición 3x3',
      credit: 'VISOR · COMPOSICIÓN DE ENCUADRE',
    },
    q3: {
      src: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1000&q=80',
      fallback: `${base}images/q3-audio.svg`,
      alt: 'Micrófono de grabación preparado para una entrevista',
      credit: 'REFERENCIA · REGISTRO DE SONIDO',
    },
    q4: {
      src: 'https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1000&q=80',
      fallback: `${base}images/q4-motion.svg`,
      alt: 'Grabación audiovisual en movimiento en exteriores',
      credit: 'REFERENCIA · CÁMARA EN MOVIMIENTO',
    },
    q6: {
      src: `${base}images/q6-timeline.svg`,
      alt: 'Línea de tiempo de edición de video con pistas de video, voz, efectos y música',
      credit: 'LÍNEA DE TIEMPO · PISTAS DE EDICIÓN',
    },
    q8: {
      src: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1000&q=80',
      fallback: `${base}images/q6-timeline.svg`,
      alt: 'Estación de edición de video con línea de tiempo y mezcla de audio',
      credit: 'REFERENCIA · MEZCLA DE AUDIO',
    },
  },
};
