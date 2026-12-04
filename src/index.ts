// @ts-expect-error PDFKit's browser entry exports this helper without declaring it in @types/pdfkit.
import PDFDocument, { registerStdFonts } from "pdfkit";
import { toBlob } from "pdfkit/output";
import Helvetica from "pdfkit/standard-fonts/Helvetica";

import defaultsJson from "./data/defaults.json";

registerStdFonts(Helvetica);

const UNIT_TO_POINTS = {
  mm: 72 / 25.4,
  cm: 72 / 2.54,
  in: 72,
  px: 0.75,
  pt: 1,
} as const;
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png"]);
const FIT_EPSILON_POINTS = 1e-6;

export type SizeUnit = keyof typeof UNIT_TO_POINTS;
export type ImageSetting =
  "copies" | "width" | "height" | "gap" | "keepAspectRatio";

export interface Size {
  unit: SizeUnit;
  value: number;
}

export interface DefaultSettings {
  page: {
    size: string;
    margin: Size;
  };
  sampleImage: string;
  image: {
    copies: number;
    gap: Size;
    width: Size;
    height: { unit: SizeUnit };
    keepAspectRatio: boolean;
  };
}

export const DEFAULT_SETTINGS = defaultsJson as DefaultSettings;

export interface RawPageSize {
  id: string;
  name: string;
  width: Size;
  height: Size;
}

export interface PageSize {
  id: string;
  name: string;
  width: Size;
  height: Size;
  widthPoints: number;
  heightPoints: number;
}

export function createPageSize(raw: RawPageSize): PageSize {
  return {
    ...raw,
    widthPoints: dimensionInPoints(raw.width.value, raw.width.unit),
    heightPoints: dimensionInPoints(raw.height.value, raw.height.unit),
  };
}

export interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
  copies: string;
  width: Size;
  height: Size;
  gap: Size;
  aspectRatio: number | null;
  keepAspectRatio: boolean;
}

export interface NaturalImageSize {
  width: number;
  height: number;
}

export interface PrintableBounds {
  widthPoints: number;
  heightPoints: number;
}

export interface ImagePlacement {
  image: ImageItem;
  copyIndex: number;
  pageIndex: number;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageLayout {
  placements: ImagePlacement[];
  pageCount: number;
}

export function dimensionInPoints(value: number, unit: SizeUnit): number {
  return value * UNIT_TO_POINTS[unit];
}

function roundSize(size: Size): Size {
  return { unit: size.unit, value: Number(size.value.toFixed(3)) };
}

export function clampSize(size: Size, maxPoints: number): Size {
  const points = dimensionInPoints(size.value, size.unit);
  if (!Number.isFinite(points) || points <= maxPoints) {
    return size;
  }
  return {
    unit: size.unit,
    value: Math.floor((maxPoints / UNIT_TO_POINTS[size.unit]) * 1000) / 1000,
  };
}

export function convertSize(size: Size, to: SizeUnit): Size {
  return roundSize({
    unit: to,
    value: dimensionInPoints(size.value, size.unit) / UNIT_TO_POINTS[to],
  });
}

export function getAspectSize(
  size: Size,
  targetUnit: SizeUnit,
  aspectRatio: number,
  sourceAxis: "width" | "height",
): Size {
  const sourcePoints = dimensionInPoints(size.value, size.unit);
  const targetPoints =
    sourceAxis === "width"
      ? sourcePoints / aspectRatio
      : sourcePoints * aspectRatio;
  return roundSize({
    unit: targetUnit,
    value: targetPoints / UNIT_TO_POINTS[targetUnit],
  });
}

export function getImageLayout(
  images: readonly ImageItem[],
  pageSize: PageSize,
  marginPoints: number,
): ImageLayout {
  const placements: ImagePlacement[] = [];
  let x = marginPoints;
  let y = marginPoints;
  let rowHeight = 0;
  let rowGap = 0;
  let pageCount = 1;

  for (const image of images) {
    const width = dimensionInPoints(image.width.value, image.width.unit);
    const height = dimensionInPoints(image.height.value, image.height.unit);
    const gap = dimensionInPoints(image.gap.value, image.gap.unit);

    for (let copyIndex = 0; copyIndex < Number(image.copies); copyIndex += 1) {
      if (
        x + width >
        pageSize.widthPoints - marginPoints + FIT_EPSILON_POINTS
      ) {
        x = marginPoints;
        y += rowHeight + rowGap;
        rowHeight = 0;
        rowGap = 0;
      }

      if (
        y + height >
        pageSize.heightPoints - marginPoints + FIT_EPSILON_POINTS
      ) {
        pageCount += 1;
        x = marginPoints;
        y = marginPoints;
        rowHeight = 0;
        rowGap = 0;
      }

      placements.push({
        image,
        copyIndex,
        pageIndex: pageCount - 1,
        x,
        y,
        width,
        height,
      });
      x += width + gap;
      rowHeight = Math.max(rowHeight, height);
      rowGap = Math.max(rowGap, gap);
    }
  }

  return { placements, pageCount };
}

export function isSupportedImageType(file: File): boolean {
  return SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase());
}

export function getImageNaturalSize(file: File): Promise<NaturalImageSize> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve({ width: image.naturalWidth, height: image.naturalHeight });
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image dimensions."));
    };
    image.src = url;
  });
}

export function createImageItem(
  file: File,
  natural: NaturalImageSize,
  printable: PrintableBounds,
): ImageItem {
  const aspectRatio = natural.width / natural.height;
  const maxWidthPoints =
    printable.widthPoints > 0
      ? printable.widthPoints
      : Number.POSITIVE_INFINITY;
  const maxHeightPoints =
    printable.heightPoints > 0
      ? printable.heightPoints
      : Number.POSITIVE_INFINITY;
  const imageDefaults = DEFAULT_SETTINGS.image;
  const defaultWidthPoints = dimensionInPoints(
    imageDefaults.width.value,
    imageDefaults.width.unit,
  );
  let widthPoints = Math.min(defaultWidthPoints, maxWidthPoints);
  let heightPoints = widthPoints / aspectRatio;
  if (heightPoints > maxHeightPoints) {
    heightPoints = maxHeightPoints;
    widthPoints = heightPoints * aspectRatio;
  }
  const width =
    Math.floor(
      (widthPoints / UNIT_TO_POINTS[imageDefaults.width.unit]) * 1000,
    ) / 1000;
  const height =
    Math.floor(
      (heightPoints / UNIT_TO_POINTS[imageDefaults.height.unit]) * 1000,
    ) / 1000;

  return {
    id: crypto.randomUUID(),
    file,
    previewUrl: URL.createObjectURL(file),
    copies: String(imageDefaults.copies),
    width: { unit: imageDefaults.width.unit, value: width },
    height: { unit: imageDefaults.height.unit, value: height },
    gap: { ...imageDefaults.gap },
    aspectRatio,
    keepAspectRatio: imageDefaults.keepAspectRatio,
  };
}

export function getImageIssues(
  image: ImageItem,
  pageSize: PageSize,
  marginPoints: number,
): string[] {
  const issues: string[] = [];
  const copies = Number(image.copies);
  const width = dimensionInPoints(image.width.value, image.width.unit);
  const height = dimensionInPoints(image.height.value, image.height.unit);

  if (!Number.isInteger(copies) || copies < 1) {
    issues.push("Copy count must be a positive whole number.");
  }
  if (width <= 0) {
    issues.push("Width must be a positive number.");
  } else if (
    width >
    pageSize.widthPoints - marginPoints * 2 + FIT_EPSILON_POINTS
  ) {
    issues.push(`Width exceeds the printable ${pageSize.name} page width.`);
  }
  if (height <= 0) {
    issues.push("Height must be a positive number.");
  } else if (
    height >
    pageSize.heightPoints - marginPoints * 2 + FIT_EPSILON_POINTS
  ) {
    issues.push(`Height exceeds the printable ${pageSize.name} page height.`);
  }

  return issues;
}

export async function createPdf(
  images: readonly ImageItem[],
  pageSize: PageSize,
  marginPoints: number,
): Promise<{ blob: Blob; pageCount: number }> {
  const layout = getImageLayout(images, pageSize, marginPoints);
  const pdf = new PDFDocument({
    size: [pageSize.widthPoints, pageSize.heightPoints],
    margin: 0,
  });
  const pdfWithOpenImage = pdf as unknown as PdfWithOpenImage;
  const pdfOutput = toBlob(pdf);
  let currentPageIndex = 0;
  let generationError: unknown;

  try {
    let placementIndex = 0;
    for (const image of images) {
      const firstPlacementIndex = placementIndex;
      while (
        placementIndex < layout.placements.length &&
        layout.placements[placementIndex].image === image
      ) {
        placementIndex += 1;
      }
      if (firstPlacementIndex === placementIndex) {
        continue;
      }
      const fileBuffer = await image.file.arrayBuffer();
      const embeddedImage = pdfWithOpenImage.openImage(fileBuffer);

      for (
        let index = firstPlacementIndex;
        index < placementIndex;
        index += 1
      ) {
        const placement = layout.placements[index];
        while (currentPageIndex < placement.pageIndex) {
          pdf.addPage({
            size: [pageSize.widthPoints, pageSize.heightPoints],
            margin: 0,
          });
          currentPageIndex += 1;
        }

        pdf.image(embeddedImage as ArrayBuffer, placement.x, placement.y, {
          width: placement.width,
          height: placement.height,
        });
      }
    }
  } catch (error) {
    generationError = error;
  }

  pdf.end();
  const blob = await pdfOutput;
  if (generationError) {
    throw generationError;
  }
  return { blob, pageCount: layout.pageCount };
}
