import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";

export type PdfTable = { title: string; head: string[]; rows: (string | number)[][] };
const page = { w: 595, h: 842, margin: 48 };
const ink = rgb(0.04, 0.04, 0.05);
const grey = rgb(0.42, 0.44, 0.47);
const red = rgb(0.88, 0.15, 0.12);

/** The built-in PDF fonts know Western letters only, and have no rupee sign. */
export const printable = (value: string | number) => String(value).replace(/₹\s?/g, "INR ").replace(/[→–—]/g, "-").replace(/[^\x20-\x7e\xa0-\xff]/g, "?");

const fit = (font: PDFFont, text: string, size: number, width: number) => {
  let t = printable(text);
  if (font.widthOfTextAtSize(t, size) <= width) return t;
  while (t && font.widthOfTextAtSize(`${t}...`, size) > width) t = t.slice(0, -1);
  return `${t}...`;
};

/** A plain A4 document: heading, a few lines, then tables that run on to new pages. */
export async function makePdf(title: string, lines: string[], tables: PdfTable[], foot = "Leon Maestro de Fitness"): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(printable(title));
  const [normal, bold] = [await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold)];
  const width = page.w - page.margin * 2;
  let sheet = doc.addPage([page.w, page.h]);
  let y = page.h - page.margin;
  const room = (need: number) => {
    if (y - need > page.margin + 16) return;
    sheet = doc.addPage([page.w, page.h]);
    y = page.h - page.margin;
  };
  const write = (text: string, x: number, size: number, font = normal, color = ink, max = width) => sheet.drawText(fit(font, text, size, max), { x, y, size, font, color });

  sheet.drawRectangle({ x: page.margin, y: y - 2, width: 28, height: 4, color: red });
  y -= 30;
  write(title, page.margin, 22, bold);
  y -= 24;
  for (const line of lines) {
    room(16);
    write(line, page.margin, 10, normal, grey);
    y -= 15;
  }
  for (const table of tables) {
    const cells = table.head.length;
    // Names need more room than numbers.
    const first = cells > 1 ? width * Math.max(0.28, 1 / cells) : width;
    const at = (i: number) => (i === 0 ? page.margin : page.margin + first + ((width - first) / (cells - 1)) * (i - 1));
    const max = (i: number) => (i === 0 ? first : (width - first) / (cells - 1)) - 6;
    const header = () => {
      table.head.forEach((h, i) => write(h, at(i), 8, bold, grey, max(i)));
      y -= 6;
      sheet.drawLine({ start: { x: page.margin, y }, end: { x: page.w - page.margin, y }, thickness: 0.6, color: grey });
      y -= 14;
    };
    room(80);
    y -= 18;
    write(table.title, page.margin, 13, bold);
    y -= 20;
    header();
    if (!table.rows.length) {
      write("Nothing in this period.", page.margin, 9.5, normal, grey);
      y -= 16;
    }
    for (const row of table.rows) {
      const before = sheet;
      room(18);
      if (sheet !== before) header();
      row.forEach((c, i) => write(String(c), at(i), 9.5, i ? normal : bold, ink, max(i)));
      y -= 17;
    }
  }
  doc.getPages().forEach((p, i, all) => p.drawText(`${printable(foot)}  |  ${i + 1} of ${all.length}`, { x: page.margin, y: 28, size: 8, font: normal, color: grey }));
  return doc.save();
}
