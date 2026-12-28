"use client";

import { useEffect, useRef, useState } from "react";
import { Download, FileText, RotateCcw, ZoomIn, ZoomOut } from "lucide-react";

interface A4PdfViewerShellProps {
  fileName: string;
  children: React.ReactNode;
}

// Standard A4 dimensions at 96 DPI: 210mm x 297mm = 794px x 1123px
const A4_WIDTH_PX = 794;
const A4_MIN_HEIGHT_PX = 1123;

export function A4PdfViewerShell({ fileName, children }: A4PdfViewerShellProps) {
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState(1);
  const [zoomMultiplier, setZoomMultiplier] = useState(1);
  const [sheetHeight, setSheetHeight] = useState(A4_MIN_HEIGHT_PX);

  useEffect(() => {
    const computeScale = () => {
      const vw = window.innerWidth;
      const horizontalPadding = vw < 640 ? 16 : 48;
      const available = Math.max(280, vw - horizontalPadding);
      const nextFit = available < A4_WIDTH_PX ? available / A4_WIDTH_PX : 1;
      setFitScale(nextFit);
    };

    computeScale();
    window.addEventListener("resize", computeScale);
    return () => window.removeEventListener("resize", computeScale);
  }, []);

  useEffect(() => {
    const el = sheetRef.current;
    if (!el) return;

    const updateHeight = () => {
      setSheetHeight(Math.max(A4_MIN_HEIGHT_PX, el.offsetHeight));
    };

    updateHeight();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateHeight);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [children]);

  const effectiveScale = Math.min(2, Math.max(0.3, fitScale * zoomMultiplier));
  const scaledWidth = Math.round(A4_WIDTH_PX * effectiveScale);
  const scaledHeight = Math.round(sheetHeight * effectiveScale);

  return (
    <div className="min-h-screen bg-[#525659] text-black flex flex-col print:bg-white print:min-h-0">
      <style>{`
        @media print {
          @page {
            size: A4 portrait;
            margin: 10mm;
          }
          body {
            background: #FFFFFF !important;
          }
          .a4-pdf-scale-wrapper {
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
          }
          .a4-pdf-sheet {
            transform: none !important;
            width: 100% !important;
            min-height: 0 !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
        }
      `}</style>

      {/* Minimal Chrome-style PDF Viewer Top Toolbar (No internal EMR links) */}
      <div className="no-print print:hidden sticky top-0 z-40 bg-[#323639] text-white border-b border-black/30 px-3 sm:px-6 py-2.5 flex items-center justify-between gap-2 shadow-md">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-gray-300 shrink-0" />
          <span className="text-xs sm:text-sm font-semibold truncate text-gray-100">
            {fileName}
          </span>
          <span className="hidden sm:inline-block text-[11px] font-mono text-gray-400 bg-black/25 px-2 py-0.5 rounded">
            A4 • 1 / 1
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Zoom Controls */}
          <div className="flex items-center bg-black/25 rounded-lg p-0.5 border border-white/10">
            <button
              type="button"
              onClick={() =>
                setZoomMultiplier((z) => Math.max(0.75, Math.round((z - 0.2) * 100) / 100))
              }
              className="p-1.5 text-gray-300 hover:text-white hover:bg-white/10 rounded transition cursor-pointer"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-2 text-[11px] font-mono text-gray-200 select-none">
              {Math.round(effectiveScale * 100)}%
            </span>
            <button
              type="button"
              onClick={() =>
                setZoomMultiplier((z) => Math.min(1.8, Math.round((z + 0.2) * 100) / 100))
              }
              className="p-1.5 text-gray-300 hover:text-white hover:bg-white/10 rounded transition cursor-pointer"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            {zoomMultiplier !== 1 && (
              <button
                type="button"
                onClick={() => setZoomMultiplier(1)}
                className="p-1.5 text-gray-300 hover:text-white hover:bg-white/10 rounded transition cursor-pointer"
                title="Fit to Screen"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Save / Print as A4 PDF */}
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3 py-1.5 rounded-lg bg-[#2A5CAA] hover:bg-[#356fd1] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition cursor-pointer"
            title="Download or Print A4 PDF"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>
        </div>
      </div>

      {/* Centered A4 Paper Canvas */}
      <div className="flex-1 w-full overflow-x-auto py-4 sm:py-8 px-2 sm:px-6 flex justify-center items-start print:p-0 print:block">
        <div
          className="a4-pdf-scale-wrapper relative mx-auto"
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
          }}
        >
          <div
            ref={sheetRef}
            className="a4-pdf-sheet bg-white text-black shadow-[0_12px_40px_rgba(0,0,0,0.45)] flex flex-col justify-between font-sans leading-normal"
            style={{
              width: `${A4_WIDTH_PX}px`,
              minHeight: `${A4_MIN_HEIGHT_PX}px`,
              padding: "44px 48px",
              transform: `scale(${effectiveScale})`,
              transformOrigin: "top left",
            }}
          >
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
