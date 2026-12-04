declare module "pdfkit/output" {
  export function toBlob(document: PDFKit.PDFDocument): Promise<Blob>;
}

declare module "pdfkit/standard-fonts/Helvetica" {
  const Helvetica: unknown;
  export default Helvetica;
}

interface PdfWithOpenImage {
  openImage(src: ArrayBuffer | Uint8Array | string): unknown;
}
