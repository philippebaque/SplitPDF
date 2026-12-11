import { useEffect, useRef, useState } from "react";
import * as pdfjsLib from "pdfjs-dist";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { formatTemplate } from "../i18n";
import { TranslationStrings } from "../i18n/types";

interface PageZoomModalProps {
  t: TranslationStrings;
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageCount: number;
  initialPage: number;
  selectedPages: number[];
  onTogglePage: (pageNumber: number) => void;
  onClose: () => void;
}

export function PageZoomModal({
  t,
  pdfDoc,
  pageCount,
  initialPage,
  selectedPages,
  onTogglePage,
  onClose,
}: PageZoomModalProps) {
  const [page, setPage] = useState(initialPage);
  const [zoom, setZoom] = useState(1.1);
  const [isRendering, setIsRendering] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const selectionIndex = selectedPages.indexOf(page);
  const isSelected = selectionIndex !== -1;

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;

    async function render() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      setIsRendering(true);
      try {
        const pdfPage = await pdfDoc.getPage(page);
        if (cancelled) return;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const viewport = pdfPage.getViewport({ scale: zoom });
        const scaledViewport = pdfPage.getViewport({ scale: zoom * dpr });

        canvas.width = Math.floor(scaledViewport.width);
        canvas.height = Math.floor(scaledViewport.height);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;

        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        renderTask = pdfPage.render({
          canvasContext: ctx,
          viewport: scaledViewport,
          canvas,
        });
        await renderTask.promise;
      } catch {
        // Ignore cancelled render
      } finally {
        if (!cancelled) {
          setIsRendering(false);
        }
      }
    }

    render();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, page, zoom]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-zoom"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header zoom-modal-header">
          <h3>{formatTemplate(t.zoomModalTitle, { page, total: pageCount })}</h3>

          <div className="zoom-modal-toolbar">
            <button
              type="button"
              className={`btn btn-sm ${isSelected ? "btn-primary" : "btn-secondary"}`}
              onClick={() => onTogglePage(page)}
            >
              {isSelected && <Check size={14} />}
              <span>
                {isSelected
                  ? formatTemplate(t.zoomSelectedBadge, { order: selectionIndex + 1 })
                  : t.zoomSelectPage}
              </span>
            </button>

            <div className="pager-control">
              <button
                type="button"
                className="icon-btn"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                title={t.prevPage}
              >
                <ChevronLeft size={16} />
              </button>
              <span className="page-indicator">
                {page} / {pageCount}
              </span>
              <button
                type="button"
                className="icon-btn"
                disabled={page >= pageCount}
                onClick={() => setPage((p) => Math.min(pageCount, p + 1))}
                title={t.nextPage}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="zoom-control">
              <button
                type="button"
                className="icon-btn"
                disabled={zoom <= 0.6}
                onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                title={t.zoomOut}
              >
                <ZoomOut size={16} />
              </button>
              <span className="zoom-value">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                className="icon-btn"
                disabled={zoom >= 2.5}
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                title={t.zoomIn}
              >
                <ZoomIn size={16} />
              </button>
            </div>

            <button type="button" className="icon-btn" onClick={onClose} aria-label={t.close}>
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="zoom-modal-viewport">
          {isRendering && (
            <div className="preview-loading-overlay">
              <Loader2 size={18} className="spin" />
            </div>
          )}
          <div className="single-pane">
            <div className="canvas-frame">
              <canvas ref={canvasRef} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
