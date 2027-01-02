/** What every portal form gets back. `link` is shown for copying, `go` is the page to open next. */
export type ActionState = { ok: boolean; message: string; link?: string; share?: string; go?: string } | null;
export type PortalAction = (previous: ActionState, form: FormData) => Promise<ActionState>;
