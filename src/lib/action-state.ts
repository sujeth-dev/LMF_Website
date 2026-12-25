/** What every portal form gets back. `link` is shown for copying. */
export type ActionState = { ok: boolean; message: string; link?: string; share?: string } | null;
export type PortalAction = (previous: ActionState, form: FormData) => Promise<ActionState>;
