/** Erreur à renvoyer telle quelle au navigateur (droits, validation, conflit). */
export class ErreurApi extends Error {
  constructor(readonly status: number, message: string, readonly details?: unknown) {
    super(message);
  }
}
