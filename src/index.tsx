import type { ChangeEvent, DragEvent } from "react";
import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  TbAspectRatio,
  TbChevronDown,
  TbDownload,
  TbMinus,
  TbPlus,
  TbTrash,
  TbUpload,
} from "react-icons/tb";

import logoUrl from "./data/logo.svg";
import pageSizes from "./data/page-sizes.json";
import type {
  ImageItem,
  ImageSetting,
  PageSize,
  RawPageSize,
  Size,
  SizeUnit,
} from "./index.ts";
import {
  clampSize,
  convertSize,
  createImageItem,
  createPageSize,
  createPdf,
  DEFAULT_SETTINGS,
  dimensionInPoints,
  getAspectSize,
  getImageIssues,
  getImageNaturalSize,
  isSupportedImageType,
} from "./index.ts";

const PAGE_SIZES: PageSize[] = (pageSizes as RawPageSize[]).map(createPageSize);

function formatPageSizeDimensions(pageSize: PageSize): string {
  const { width, height } = pageSize;
  return width.unit === height.unit
    ? `${width.value} × ${height.value} ${width.unit}`
    : `${width.value} ${width.unit} × ${height.value} ${height.unit}`;
}

function getDefaultPageSize(): PageSize {
  const defaultPageSize = PAGE_SIZES.find(
    (pageSize) => pageSize.id === DEFAULT_SETTINGS.page.size,
  );
  if (!defaultPageSize) {
    throw new Error(
      `The page sizes data must include the default page size "${DEFAULT_SETTINGS.page.size}".`,
    );
  }
  return defaultPageSize;
}

function ImageCard({
  image,
  pageSize,
  marginPoints,
  onUpdate,
  onAspectRatioChange,
  onRemove,
}: {
  image: ImageItem;
  pageSize: PageSize;
  marginPoints: number;
  onUpdate: {
    (id: string, setting: "copies" | "keepAspectRatio", value: string): void;
    (id: string, setting: "width" | "height" | "gap", value: Size): void;
  };
  onAspectRatioChange: (id: string, width: number, height: number) => void;
  onRemove: (id: string) => void;
}) {
  const issues = getImageIssues(image, pageSize, marginPoints);
  const labelId = `image-name-${image.id}`;
  const copiesInvalid = issues.some((issue) =>
    issue.startsWith("Copy count"),
  );

  function stepCopies(delta: number) {
    const current = Number(image.copies);
    const base =
      Number.isFinite(current) && current >= 1 ? Math.floor(current) : 1;
    onUpdate(image.id, "copies", String(Math.max(1, base + delta)));
  }

  useEffect(() => {
    return () => URL.revokeObjectURL(image.previewUrl);
  }, [image.previewUrl]);

  return (
    <article
      aria-labelledby={labelId}
      className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/80"
    >
      <div className="grid grid-cols-[7rem_minmax(0,1fr)] sm:grid-cols-[10rem_minmax(0,1fr)]">
        <div className="relative w-full self-stretch overflow-hidden bg-zinc-800">
          <img
            src={image.previewUrl}
            alt={`Preview of ${image.file.name}`}
            onLoad={(event) =>
              onAspectRatioChange(
                image.id,
                event.currentTarget.naturalWidth,
                event.currentTarget.naturalHeight,
              )
            }
            className="absolute inset-0 h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0 p-3">
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <h3
                id={labelId}
                className="truncate text-sm font-semibold text-zinc-100"
              >
                {image.file.name}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-500">
                {(image.file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <button
              type="button"
              aria-label={`Remove ${image.file.name}`}
              onClick={() => onRemove(image.id)}
              className="shrink-0 rounded-md p-1.5 text-zinc-500 transition hover:bg-rose-950/60 hover:text-rose-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <TbTrash aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex items-end gap-x-3">
            <DimensionInput
              label="Width"
              className="min-w-0 flex-1"
              size={image.width}
              hasError={issues.some((issue) => issue.startsWith("Width"))}
              onChange={(size) => onUpdate(image.id, "width", size)}
            />
            <DimensionInput
              label="Height"
              className="min-w-0 flex-1"
              size={image.height}
              hasError={issues.some((issue) => issue.startsWith("Height"))}
              onChange={(size) => onUpdate(image.id, "height", size)}
            />
            <label
              title="Keep aspect ratio"
              className="shrink-0 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={image.keepAspectRatio}
                aria-label="Keep aspect ratio"
                onChange={(event) =>
                  onUpdate(
                    image.id,
                    "keepAspectRatio",
                    String(event.currentTarget.checked),
                  )
                }
                className="peer sr-only"
              />
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-md border transition peer-focus-visible:ring-2 peer-focus-visible:ring-violet-500/30 ${
                  image.keepAspectRatio
                    ? "border-violet-500/60 bg-violet-500/10 text-violet-300"
                    : "border-zinc-700 bg-zinc-900 text-zinc-500 hover:border-zinc-600 hover:text-zinc-300"
                }`}
              >
                <TbAspectRatio aria-hidden="true" className="h-4 w-4" />
              </span>
            </label>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-x-3">
            <label className="min-w-0 text-[11px] font-medium text-zinc-400">
              <span className="mb-1">Copies</span>
              <span
                className={`mt-1 flex h-8 overflow-hidden rounded-md border bg-zinc-950 transition focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 ${
                  copiesInvalid ? "border-rose-500/70" : "border-zinc-700"
                }`}
              >
                <input
                  type="number"
                  min="1"
                  step="1"
                  inputMode="numeric"
                  value={image.copies}
                  aria-invalid={copiesInvalid}
                  onChange={(event) =>
                    onUpdate(image.id, "copies", event.currentTarget.value)
                  }
                  className="min-w-0 flex-1 bg-transparent px-2 text-xs text-zinc-100 outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none max-sm:text-base"
                />
                <button
                  type="button"
                  aria-label="Decrease copies"
                  onClick={() => stepCopies(-1)}
                  className="flex w-8 shrink-0 items-center justify-center border-l border-zinc-700 bg-zinc-800 text-zinc-400 transition hover:bg-zinc-700 hover:text-zinc-100 active:bg-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                >
                  <TbMinus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Increase copies"
                  onClick={() => stepCopies(1)}
                  className="flex w-8 shrink-0 items-center justify-center border-l border-zinc-700 bg-zinc-800 text-zinc-400 transition hover:bg-zinc-700 hover:text-zinc-100 active:bg-zinc-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                >
                  <TbPlus aria-hidden="true" className="h-3.5 w-3.5" />
                </button>
              </span>
            </label>
            <DimensionInput
              label="Gap"
              className="min-w-0"
              size={image.gap}
              hasError={issues.some((issue) => issue.startsWith("Gap"))}
              onChange={(size) => onUpdate(image.id, "gap", size)}
            />
          </div>
        </div>
      </div>

      {issues.length > 0 && (
        <ul
          className="mx-3 mb-3 space-y-1 text-xs text-rose-300"
          aria-label={`Settings errors for ${image.file.name}`}
        >
          {issues.map((issue) => (
            <li key={issue}>{issue}</li>
          ))}
        </ul>
      )}
    </article>
  );
}

function DimensionInput({
  label,
  size,
  hasError,
  className = "",
  onChange,
}: {
  label: string;
  size: Size;
  hasError: boolean;
  className?: string;
  onChange: (size: Size) => void;
}) {
  const [text, setText] = useState(String(size.value));
  useEffect(() => {
    setText(String(size.value));
  }, [size.value]);

  return (
    <label className={`text-[11px] font-medium text-zinc-400 ${className}`}>
      <span className="mb-1">{label}</span>
      <span
        className={`mt-1 flex h-8 overflow-hidden rounded-md border bg-zinc-950 transition focus-within:border-violet-500 focus-within:ring-2 focus-within:ring-violet-500/20 ${
          hasError ? "border-rose-500/70" : "border-zinc-700"
        }`}
      >
        <input
          type="text"
          inputMode="decimal"
          value={text}
          aria-invalid={hasError}
          onChange={(event) => {
            const nextText = event.currentTarget.value;
            setText(nextText);
            const parsed = Number(nextText);
            if (nextText.trim() !== "" && Number.isFinite(parsed)) {
              onChange({ unit: size.unit, value: parsed });
            }
          }}
          onBlur={() => setText(String(size.value))}
          className="min-w-0 flex-1 bg-transparent px-2 text-xs text-zinc-100 outline-none max-sm:text-base"
        />
        <span className="relative flex w-14 shrink-0 items-center border-l border-zinc-700 bg-zinc-800">
          <select
            aria-label={`${label} unit`}
            value={size.unit}
            onChange={(event) =>
              onChange(convertSize(size, event.currentTarget.value as SizeUnit))
            }
            className="h-full w-full appearance-none pr-6 pl-2.5 text-xs text-zinc-200 outline-none"
          >
            <option value="mm">mm</option>
            <option value="cm">cm</option>
            <option value="in">in</option>
            <option value="px">px</option>
            <option value="pt">pt</option>
          </select>
          <TbChevronDown
            aria-hidden="true"
            className="pointer-events-none absolute right-2 h-3 w-3 text-zinc-500"
          />
        </span>
      </span>
    </label>
  );
}

function App() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [pageSize, setPageSize] = useState<PageSize>(getDefaultPageSize);
  const [pageMargin, setPageMargin] = useState<Size>(() => ({
    ...DEFAULT_SETTINGS.page.margin,
  }));
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [generationError, setGenerationError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sampleLoadedRef = useRef(false);
  const marginPoints = dimensionInPoints(pageMargin.value, pageMargin.unit);
  const marginInvalid = !Number.isFinite(marginPoints) || marginPoints < 0;
  const maxWidthPoints = marginInvalid
    ? Number.POSITIVE_INFINITY
    : pageSize.widthPoints - marginPoints * 2;
  const maxHeightPoints = marginInvalid
    ? Number.POSITIVE_INFINITY
    : pageSize.heightPoints - marginPoints * 2;

  useEffect(() => {
    if (sampleLoadedRef.current) {
      return;
    }
    sampleLoadedRef.current = true;
    void loadSampleImage().catch(() => {});
  }, []);

  useEffect(() => {
    return () => {
      if (pdfUrl) {
        URL.revokeObjectURL(pdfUrl);
      }
    };
  }, [pdfUrl]);

  useEffect(() => {
    let cancelled = false;
    if (marginInvalid) {
      setPdfUrl(null);
      setGenerationError("Page margin must be a non-negative number.");
      setIsGenerating(false);
      return () => {
        cancelled = true;
      };
    }

    const issues = images.flatMap((image) =>
      getImageIssues(image, pageSize, marginPoints).map(
        (issue) => `${image.file.name}: ${issue}`,
      ),
    );
    if (issues.length > 0) {
      setPdfUrl(null);
      setGenerationError(
        `Review the image settings below:\n${issues.join("\n")}`,
      );
      setIsGenerating(false);
      return () => {
        cancelled = true;
      };
    }

    setGenerationError("");
    setIsGenerating(true);

    const timeout = window.setTimeout(
      async () => {
        try {
          const { blob } = await createPdf(images, pageSize, marginPoints);
          const nextPdfUrl = URL.createObjectURL(blob);
          if (cancelled) {
            URL.revokeObjectURL(nextPdfUrl);
            return;
          }

          setPdfUrl(nextPdfUrl);
          setIsGenerating(false);
        } catch (error) {
          if (cancelled) {
            return;
          }
          setGenerationError(
            `Could not create the PDF: ${error instanceof Error ? error.message : String(error)}`,
          );
          setPdfUrl(null);
          setIsGenerating(false);
        }
      },
      images.length === 0 ? 0 : 500,
    );

    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [images, pageSize, pageMargin, marginInvalid]);

  async function addFiles(files: FileList | File[]) {
    const nextImages: ImageItem[] = [];
    const nextErrors: string[] = [];
    const safeMarginPoints = marginInvalid ? 0 : marginPoints;
    const printable = {
      widthPoints: pageSize.widthPoints - safeMarginPoints * 2,
      heightPoints: pageSize.heightPoints - safeMarginPoints * 2,
    };

    for (const file of files) {
      if (!isSupportedImageType(file)) {
        nextErrors.push(
          `${file.name}: unsupported image type. Choose a JPEG or PNG image.`,
        );
        continue;
      }

      try {
        const natural = await getImageNaturalSize(file);
        nextImages.push(createImageItem(file, natural, printable));
      } catch {
        nextErrors.push(`${file.name}: could not read the image dimensions.`);
      }
    }

    setImages((current) => [...current, ...nextImages]);
    setFileErrors(nextErrors);
    setGenerationError("");
  }

  async function loadSampleImage() {
    const response = await fetch(DEFAULT_SETTINGS.sampleImage);
    if (!response.ok) {
      throw new Error(`Sample image request failed (${response.status}).`);
    }
    const blob = await response.blob();
    await addFiles([
      new File([blob], "sample.jpg", { type: blob.type || "image/jpeg" }),
    ]);
  }

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    if (event.currentTarget.files) {
      addFiles(event.currentTarget.files);
    }
    event.currentTarget.value = "";
  }

  function handleDrop(event: DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    addFiles(event.dataTransfer.files);
  }

  function handlePageSizeChange(event: ChangeEvent<HTMLSelectElement>) {
    const nextPageSize = PAGE_SIZES.find(
      (candidate) => candidate.id === event.currentTarget.value,
    );
    if (!nextPageSize) {
      throw new Error(`Unknown page size: ${event.currentTarget.value}`);
    }
    setPageSize(nextPageSize);
    setGenerationError("");
  }

  function updateImage(
    id: string,
    setting: "copies" | "keepAspectRatio",
    value: string,
  ): void;
  function updateImage(
    id: string,
    setting: "width" | "height" | "gap",
    value: Size,
  ): void;
  function updateImage(
    id: string,
    setting: ImageSetting,
    value: string | Size,
  ) {
    setImages((current) =>
      current.map((image) => {
        if (image.id !== id) {
          return image;
        }

        switch (setting) {
          case "copies":
            return { ...image, copies: value as string };
          case "width": {
            const width = clampSize(value as Size, maxWidthPoints);
            return {
              ...image,
              width,
              ...(image.keepAspectRatio && image.aspectRatio
                ? {
                    height: getAspectSize(
                      width,
                      image.height.unit,
                      image.aspectRatio,
                      "width",
                    ),
                  }
                : {}),
            };
          }
          case "height": {
            const height = clampSize(value as Size, maxHeightPoints);
            return {
              ...image,
              height,
              ...(image.keepAspectRatio && image.aspectRatio
                ? {
                    width: getAspectSize(
                      height,
                      image.width.unit,
                      image.aspectRatio,
                      "height",
                    ),
                  }
                : {}),
            };
          }
          case "gap":
            return { ...image, gap: value as Size };
          case "keepAspectRatio": {
            const keepAspectRatio = value === "true";
            return {
              ...image,
              keepAspectRatio,
              ...(keepAspectRatio && image.aspectRatio
                ? {
                    height: getAspectSize(
                      image.width,
                      image.height.unit,
                      image.aspectRatio,
                      "width",
                    ),
                  }
                : {}),
            };
          }
        }
      }),
    );
    setGenerationError("");
  }

  function updateAspectRatio(id: string, width: number, height: number) {
    if (width <= 0 || height <= 0) {
      return;
    }

    const aspectRatio = width / height;
    setImages((current) =>
      current.map((image) => {
        if (image.id !== id || image.aspectRatio === aspectRatio) {
          return image;
        }

        return {
          ...image,
          aspectRatio,
          ...(image.keepAspectRatio
            ? {
                height: getAspectSize(
                  image.width,
                  image.height.unit,
                  aspectRatio,
                  "width",
                ),
              }
            : {}),
        };
      }),
    );
  }

  function removeImage(id: string) {
    setImages((current) => current.filter((image) => image.id !== id));
    setGenerationError("");
  }

  function clearImages() {
    setImages([]);
    setFileErrors([]);
    setGenerationError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 lg:grid lg:h-screen lg:min-h-0 lg:grid-cols-[minmax(350px,0.84fr)_minmax(0,1.16fr)]">
      <aside className="flex min-h-[70vh] flex-col border-b border-zinc-800 bg-zinc-900/50 px-4 py-5 sm:px-6 lg:h-screen lg:min-h-0 lg:overflow-hidden lg:border-r lg:border-b-0 lg:px-7 lg:py-6">
        <header className="flex flex-col gap-3">
          <div className="flex items-center gap-3">
            <img
              src={logoUrl}
              alt=""
              className="h-10 w-10 shrink-0 drop-shadow-lg"
            />
            <div>
              <h1 className="font-semibold tracking-tight text-zinc-50">
                Image to PDF
              </h1>
              <p className="text-xs text-zinc-500">
                A private, local converter
              </p>
            </div>
            <span className="ml-auto rounded-full border border-emerald-900/80 bg-emerald-950/50 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-emerald-300 uppercase">
              On device
            </span>
          </div>
        </header>

        <section
          className="mt-6 flex flex-col gap-3 sm:flex-row"
          aria-label="Add images and configure the PDF"
        >
          <label
            htmlFor="image-files"
            onDragOver={(event) => {
              event.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`flex min-h-36 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-5 text-center transition focus-within:border-violet-400 focus-within:ring-2 focus-within:ring-violet-500/30 ${
              isDragging
                ? "border-violet-400 bg-violet-950/40"
                : "border-zinc-700 bg-zinc-900/70 hover:border-zinc-500 hover:bg-zinc-900"
            }`}
          >
            <input
              ref={fileInputRef}
              id="image-files"
              type="file"
              multiple
              accept="image/jpeg,image/png"
              onChange={handleFileChange}
              className="sr-only"
            />
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-zinc-800 text-violet-300">
              <TbUpload aria-hidden="true" className="h-5 w-5" />
            </span>
            <span className="mt-3 block text-sm font-semibold text-zinc-100">
              Drop images or <span className="text-violet-300">browse</span>
            </span>
            <span className="mt-1 block text-xs text-zinc-500">
              JPEG or PNG · select multiple
            </span>
          </label>
          <div className="flex flex-col gap-2 sm:w-max sm:min-w-[11rem] sm:flex-none">
            <label
              htmlFor="page-size"
              className="min-w-0 text-[11px] font-medium text-zinc-400"
            >
              <span className="mb-1 flex items-center justify-between">
                <span>Page size</span>
                {(isGenerating || pdfUrl) && (
                  <span
                    role="status"
                    aria-live="polite"
                    aria-label={
                      isGenerating
                        ? "Generating PDF preview"
                        : "PDF preview ready"
                    }
                    title={
                      isGenerating
                        ? "Generating PDF preview"
                        : "PDF preview ready"
                    }
                    className={
                      isGenerating
                        ? "h-2.5 w-2.5 shrink-0 animate-spin rounded-full border-2 border-amber-400 border-t-transparent"
                        : "h-2 w-2 shrink-0 rounded-full bg-green-500"
                    }
                  />
                )}
              </span>
              <span className="relative mt-1 block">
                <select
                  id="page-size"
                  value={pageSize.id}
                  onChange={handlePageSizeChange}
                  className="block h-8 w-full appearance-none rounded-md border border-zinc-700 bg-zinc-950 pr-8 pl-2 text-xs text-zinc-100 transition outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20 max-sm:text-base"
                >
                  {PAGE_SIZES.map((option) => (
                    <option key={option.id} value={option.id}>
                      {option.name} · {formatPageSizeDimensions(option)}
                    </option>
                  ))}
                </select>
                <TbChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 right-2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500"
                />
              </span>
            </label>
            <DimensionInput
              label="Page margin"
              className="min-w-0"
              size={pageMargin}
              hasError={marginInvalid}
              onChange={setPageMargin}
            />
            {pdfUrl ? (
              <a
                href={pdfUrl}
                download="images-to-pdf.pdf"
                className="flex h-8 w-full items-center justify-center gap-2 rounded-md bg-violet-500 px-3 text-sm font-semibold text-white transition hover:bg-violet-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-300 active:bg-violet-600"
              >
                <TbDownload aria-hidden="true" className="h-4 w-4" />
                Download PDF
              </a>
            ) : (
              <button
                type="button"
                disabled
                className="flex h-8 w-full cursor-not-allowed items-center justify-center gap-2 rounded-md border border-zinc-800 bg-zinc-900 px-3 text-sm font-semibold text-zinc-600"
              >
                <TbDownload aria-hidden="true" className="h-4 w-4" />
                Download PDF
              </button>
            )}
          </div>
        </section>

        {(fileErrors.length > 0 || generationError) && (
          <div
            role="alert"
            aria-live="assertive"
            className="mt-4 rounded-lg border border-rose-900/70 bg-rose-950/40 px-3 py-2 text-xs leading-5 text-rose-200"
          >
            {fileErrors.map((error) => (
              <p key={error}>{error}</p>
            ))}
            {generationError && (
              <p className="whitespace-pre-line">{generationError}</p>
            )}
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Images</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {images.length === 0
                ? "Set a size and copy count for each."
                : `${images.length} selected · in this order`}
            </p>
          </div>
          {images.length > 0 && (
            <button
              type="button"
              onClick={clearImages}
              className="rounded-md px-2 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              Clear all
            </button>
          )}
        </div>

        <div className="mt-3 min-h-24 flex-1 space-y-2 overflow-y-auto pr-1">
          {images.length > 0 ? (
            images.map((image) => (
              <ImageCard
                key={image.id}
                image={image}
                pageSize={pageSize}
                marginPoints={marginPoints}
                onUpdate={updateImage}
                onAspectRatioChange={updateAspectRatio}
                onRemove={removeImage}
              />
            ))
          ) : (
            <div className="flex min-h-24 items-center justify-center rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-4 text-center text-xs text-zinc-600">
              Your selected images will appear here.
            </div>
          )}
        </div>
      </aside>

      <section
        aria-label="PDF preview"
        className="min-h-[80vh] overflow-hidden bg-zinc-950 lg:h-screen lg:min-h-0"
      >
        {pdfUrl ? (
          <iframe
            title={`Generated ${pageSize.name} PDF preview`}
            src={pdfUrl}
            className="block h-[80vh] w-full border-0 lg:h-screen"
          />
        ) : (
          <div
            role="status"
            aria-live="polite"
            aria-busy={isGenerating}
            className="flex h-[80vh] items-center justify-center px-4 text-sm text-zinc-500 lg:h-screen"
          >
            {generationError || "Preparing PDF preview…"}
          </div>
        )}
      </section>
    </main>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) {
  throw new Error("The app root element is missing.");
}

createRoot(rootElement).render(<App />);
