import { readBarcodes } from 'zxing-wasm/reader';
import { bestCode } from '../domain/label/codes';

export interface Point { x: number; y: number }
/**
 * Angoli del codice, nel suo verso: "topLeft" è l'angolo in alto a sinistra del codice anche se l'etichetta è girata.
 * In pixel quando escono dal lettore, in frazioni (0–1) del fotogramma dopo lo scanner.
 */
export interface Corners { topLeft: Point; topRight: Point; bottomLeft: Point; bottomRight: Point }
/** Codice letto e, se il lettore li conosce, i suoi angoli nel fotogramma. */
export interface CodeHit { text: string; corners?: Corners }

/** Legge un codice Data Matrix da un fotogramma. null se non c'è o non è leggibile. */
export async function decodeDataMatrix(img: ImageData): Promise<string | null> {
  const results = await readBarcodes(img, {
    formats: ['DataMatrix'],
    maxNumberOfSymbols: 1,
    tryHarder: true,
  });
  const hit = results.find((r) => r.isValid && r.text);
  return hit ? hit.text : null;
}

/**
 * Legge tutti i codici dell'etichetta (Data Matrix, QR, codici a barre) e restituisce il più utile:
 * prima il Data Matrix GLS, poi un quadratino con l'indirizzo, poi il numero di spedizione.
 */
export async function decodeLabelCodes(img: ImageData): Promise<CodeHit | null> {
  const results = (
    await readBarcodes(img, {
      formats: ['DataMatrix', 'QRCode', 'Code128', 'Code39'],
      maxNumberOfSymbols: 4,
      tryHarder: true,
    })
  ).filter((r) => r.isValid && r.text);
  const text = bestCode(results.map((r) => r.text));
  if (text === null) return null;
  const p = results.find((r) => r.text === text)?.position;
  if (!p) return { text };
  const pt = (q: Point) => ({ x: q.x, y: q.y });
  return {
    text,
    corners: { topLeft: pt(p.topLeft), topRight: pt(p.topRight), bottomLeft: pt(p.bottomLeft), bottomRight: pt(p.bottomRight) },
  };
}
