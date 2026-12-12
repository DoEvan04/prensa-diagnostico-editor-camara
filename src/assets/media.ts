/**
 * Registro centralizado de imágenes y recursos visuales para ambos roles.
 * Cada imagen remota incluye un `fallback` local en `public/images/`.
 */
import prensaLogo from './logos/prensa.png';
import schoolLogo from './logos/fya17.png';
import type { ApplicantRole } from '../types/quiz';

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
  /** Portada visual para cada cargo (botones de rol y pase de prensa). */
  roles: Record<ApplicantRole, MediaImage>;
  /** Fotografía editorial por defecto. */
  cover: MediaImage | null;
  /** Recursos visuales de apoyo por pregunta (Editor `q1..q10` y Entrevistador `iq1..iq10`). */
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
  roles: {
    editor: {
      src: `${base}images/studio-cover.jpg`,
      fallback: `${base}images/studio-cover.svg`,
      alt: 'Cámara de video con micrófono direccional sobre mesa de prensa audiovisual',
    },
    interviewer: {
      src: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=900&q=80',
      fallback: `${base}images/role-interviewer.svg`,
      alt: 'Micrófono de prensa y libreta de redacción para cobertura y entrevistas',
    },
  },
  cover: {
    src: `${base}images/studio-cover.jpg`,
    fallback: `${base}images/studio-cover.svg`,
    alt: 'Cámara de video con micrófono direccional sobre mesa de prensa audiovisual',
  },
  questions: {
    // Editor / Cámara
    q1: {
      src: `${base}images/q1-aspect-ratio.svg`,
      alt: 'Comparativa visual de relaciones de aspecto 16:9, 9:16, 4:3 y 21:9',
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
    // Entrevistador
    iq1: {
      src: `${base}images/iq1-orthography.svg`,
      alt: 'Ficha de manual de estilo con diéresis, tildación, signos y mayúsculas',
      credit: 'MANUAL DE ESTILO · ORTOGRAFÍA',
    },
    iq7: {
      src: `${base}images/iq7-interview.svg`,
      alt: 'Esquema de entrevista escolar con pregunta abierta y escucha activa',
      credit: 'PAUTA · TÉCNICA DE ENTREVISTA',
    },
    iq8: {
      src: 'https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=1000&q=80',
      fallback: `${base}images/role-interviewer.svg`,
      alt: 'Cobertura periodística con micrófono de prensa',
      credit: 'COBERTURA · ESCUCHA ACTIVA',
    },
    iq9: {
      src: `${base}images/iq9-camera-presence.svg`,
      alt: 'Estructura de crónica de 60 segundos frente a cámara: inicio, desarrollo y cierre',
      credit: 'ESTRUCTURA · CRÓNICA EN CÁMARA',
    },
  },
};
