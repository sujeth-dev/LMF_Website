const kinds = [
  { ext: "pdf", type: "application/pdf", is: (b: Uint8Array) => text(b, 0, "%PDF-") },
  { ext: "jpg", type: "image/jpeg", is: (b: Uint8Array) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "png", type: "image/png", is: (b: Uint8Array) => text(b, 1, "PNG\r\n") && b[0] === 0x89 },
  { ext: "webp", type: "image/webp", is: (b: Uint8Array) => text(b, 0, "RIFF") && text(b, 8, "WEBP") },
];
const text = (b: Uint8Array, at: number, want: string) => [...want].every((c, i) => b[at + i] === c.charCodeAt(0));

/** What a file really is, from its first bytes. Names and browser labels are not trusted. */
export const fileKind = (bytes: Uint8Array) => kinds.find((k) => k.is(bytes)) ?? null;
export const typeOf = (path: string) => kinds.find((k) => path.endsWith(`.${k.ext}`))?.type ?? null;
