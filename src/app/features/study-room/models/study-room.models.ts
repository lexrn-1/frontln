/**
 * Modelos visuales de la sala de estudio. StudyRoomService adapta los participantes
 * recibidos en snapshots/eventos Socket.IO; el chat conserva sus propios modelos.
 */
export type ParticipantTone = 'peach' | 'mint' | 'sky' | 'rose' | 'lavender';

export interface Participant {
  /** Persisted profile avatar (HTTPS photo or preset); optional for demo data. */
  avatar?: string;
  uid?: string;
  screenSharing?: boolean;
  id: string;
  /** Nombre corto para la etiqueta de la tarjeta ("Lucía C."). */
  label: string;
  fullName: string;
  initials: string;
  tone: ParticipantTone;
  isSelf: boolean;
  /** Estado de micrófono sincronizado por realtime. */
  micOn: boolean;
  /** Estado de cámara sincronizado por realtime. */
  camOn: boolean;
}

export interface StudyGoal {
  title: string;
  detail: string;
  /** Avance del objetivo, 0–100. */
  progressPercent: number;
}

/** Datos de la sesión de estudio en curso de una sala. */
export interface StudySession {
  roomId: string;
  goal: StudyGoal | null;
  /** Inicio de la sesión (ISO 8601 UTC); `null` si aún no empezó. */
  startedAt: string | null;
}

export type RoomLayout = 'grid' | 'spotlight';
