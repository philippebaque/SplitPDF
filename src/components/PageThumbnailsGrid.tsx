import { useEffect, useMemo, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import { Check, Grid2X2, Loader2, ZoomIn } from "lucide-react";
import { ThumbnailSize } from "../types";
import { formatTemplate } from "../i18n";
import { TranslationStrings } from "../i18n/types";

interface PageThumbnailsGridProps {
  t: TranslationStrings;
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  isLoadingDoc: boolean;
  docError: string | null;
  pageCount: number;
  selectedPages: number[];
  onTogglePage: (pageNumber: number) => void;
  onInspectPage: (pageNumber: number) => void;
}

const THUMB_RENDER_WIDTH: Record<ThumbnailSize, number> = {
  sm: 150,
  md: 205,
  lg: 270,
};

interface ThumbnailCardProps {
  t: TranslationStrings;
  pdfDoc: pdfjsLib.PDFDocumentProxy | null;
  pageNumber: number;
  thumbSize: ThumbnailSize;
  selectionOrder: number | null;
  onToggle: (pageNumber: number) => void;
  onInspect: (pageNumber: number) => void;
}

function ThumbnailCard({
  t,
  pdfDoc,
  pageNumber,
  thumbSize,
  selectionOrder,
  onToggle,
  onInspect,
}: ThumbnailCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isRendering, setIsRendering] = useState(true);

  useEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: "280px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible || !pdfDoc) return;
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function renderThumb() {
      const canvas = canvasRef.current;
      if (!canvas || !pdfDoc) return;
      setIsRendering(true);
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const targetCssWidth = THUMB_RENDER_WIDTH[thumbSize];
        const scale = targetCssWidth / baseViewport.width;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const cssViewport = page.getViewport({ scale });
        const pixelViewport = page.getViewport({ scale: scale * dpr });

        canvas.width = Math.max(1, Math.floor(pixelViewport.width));
        canvas.height = Math.max(1, Math.floor(pixelViewport.height));
        canvas.style.width = `${Math.floor(cssViewport.width)}px`;
        canvas.style.height = `${Math.floor(cssViewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvasContext: ctx,
          viewport: pixelViewport,
          canvas,
        });
        await renderTask.promise;
      } catch {
        // Ignore cancelled renders on rapid resize/file change
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    }

    renderThumb();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [isVisible, pdfDoc, pageNumber, thumbSize]);

  const isSelected = selectionOrder !== null;

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-pressed={isSelected}
      className={`thumb-card ${isSelected ? "selected" : ""}`}
      onClick={() => onToggle(pageNumber)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(pageNumber);
        }
      }}
    >
      <div className="thumb-top-overlay">
        <span className={`thumb-select-badge ${isSelected ? "active" : ""}`}>
          {isSelected ? (
            <>
              <Check size={12} strokeWidth={3} />
              <span>#{selectionOrder}</span>
            </>
          ) : (
            <span className="thumb-unchecked-dot" />
          )}
        </span>

        <button
          type="button"
          className="thumb-zoom-btn"
          title={t.inspectPageTitle}
          aria-label={t.inspectPageTitle}
          onClick={(e) => {
            e.stopPropagation();
            onInspect(pageNumber);
          }}
        >
          <ZoomIn size={14} />
        </button>
      </div>

      <div className="thumb-canvas-wrap">
        {isRendering && (
          <div className="thumb-spinner">
            <Loader2 size={18} className="spin" />
          </div>
        )}
        <canvas ref={canvasRef} />
      </div>

      <div className="thumb-footer">
        <span className="thumb-page-label">
          {formatTemplate(t.pageLabel, { page: pageNumber })}
        </span>
      </div>
    </div>
  );
}

export function PageThumbnailsGrid({
  t,
  pdfDoc,
  isLoadingDoc,
  docError,
  pageCount,
  selectedPages,
  onTogglePage,
  onInspectPage,
}: PageThumbnailsGridProps) {
  const [thumbSize, setThumbSize] = useState<ThumbnailSize>("md");

  const orderMap = useMemo(() => {
    const map = new Map<number, number>();
    selectedPages.forEach((p, idx) => {
      map.set(p, idx + 1);
    });
    return map;
  }, [selectedPages]);

  const pages = useMemo(
    () => Array.from({ length: pageCount }, (_, i) => i + 1),
    [pageCount],
  );

  return (
    <section className="preview-panel">
      <div className="preview-toolbar">
        <div className="preview-title-block">
          <div className="preview-title-row">
            <Grid2X2 size={17} />
            <h2>{t.thumbnailsTitle}</h2>
            <span className="badge badge-preset-active">
              {selectedPages.length} / {pageCount}
            </span>
          </div>
          <span className="preview-hint">{t.thumbnailsHint}</span>
        </div>

        <div className="preview-controls">
          <div className="segmented-control" role="group">
            <button
              type="button"
              className={thumbSize === "sm" ? "active" : ""}
              onClick={() => setThumbSize("sm")}
            >
              {t.thumbSizeSmall}
            </button>
            <button
              type="button"
              className={thumbSize === "md" ? "active" : ""}
              onClick={() => setThumbSize("md")}
            >
              {t.thumbSizeMedium}
            </button>
            <button
              type="button"
              className={thumbSize === "lg" ? "active" : ""}
              onClick={() => setThumbSize("lg")}
            >
              {t.thumbSizeLarge}
            </button>
          </div>
        </div>
      </div>

      <div className="preview-viewport">
        {isLoadingDoc && (
          <div className="preview-loading-overlay">
            <Loader2 size={18} className="spin" />
            <span>{t.loadingThumbnails}</span>
          </div>
        )}

        {docError && <div className="preview-error">{docError}</div>}

        <div className={`thumbnails-grid size-${thumbSize}`}>
          {pages.map((pageNum) => (
            <ThumbnailCard
              key={pageNum}
              t={t}
              pdfDoc={pdfDoc}
              pageNumber={pageNum}
              thumbSize={thumbSize}
              selectionOrder={orderMap.get(pageNum) ?? null}
              onToggle={onTogglePage}
              onInspect={onInspectPage}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
