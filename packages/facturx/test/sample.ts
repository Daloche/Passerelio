// PDF d'essai avec une police du poste incorporée (jamais copiée dans le dépôt).
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import fontkit from '@pdf-lib/fontkit';
import { PDFDocument } from 'pdf-lib';

export const fontPath = [
  'C:/Windows/Fonts/arial.ttf',
  '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
  '/System/Library/Fonts/Supplemental/Arial.ttf',
].find((path) => existsSync(path));

export async function samplePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const font = await doc.embedFont(await readFile(fontPath!), { subset: true });
  doc.addPage([595, 842]).drawText('Facture F-2026-0412', { x: 50, y: 780, size: 18, font });
  return doc.save();
}
