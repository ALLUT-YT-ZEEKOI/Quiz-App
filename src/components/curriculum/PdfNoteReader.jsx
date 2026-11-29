import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { EventBus, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';

GlobalWorkerOptions.workerSrc = workerUrl;
const resources = `${import.meta.env.BASE_URL}${import.meta.env.DEV ? 'node_modules/pdfjs-dist' : 'pdf-resources'}/`;

export default function PdfNoteReader({ url, title, zoom }) {
  const container = useRef(null);
  const viewer = useRef(null);
  const zoomPercent = useRef(zoom);
  const [status, setStatus] = useState('loading');

  function fitPage() {
    const page = viewer.current?.getPageView(0);
    if (!page?.width || !container.current?.clientWidth) return;
    const scale = container.current.clientWidth * page.scale / page.width * zoomPercent.current / 100;
    if (Math.abs(viewer.current.currentScale - scale) > 0.001) viewer.current.currentScale = scale;
  }

  useEffect(() => {
    zoomPercent.current = zoom;
    fitPage();
  }, [zoom]);

  useEffect(() => {
    const controller = new AbortController();
    const eventBus = new EventBus();
    const reader = new PDFViewer({
      container: container.current, eventBus, removePageBorders: true,
      abortSignal: controller.signal
    });
    viewer.current = reader;
    let frame;
    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(fitPage);
    });
    eventBus.on('pagesinit', () => {
      fitPage();
      resize.observe(container.current);
      setStatus('ready');
    });
    const task = getDocument({
      url, cMapUrl: resources + 'cmaps/', cMapPacked: true,
      standardFontDataUrl: resources + 'standard_fonts/', wasmUrl: resources + 'wasm/'
    });
    task.promise.then((pdf) => {
      if (!controller.signal.aborted) reader.setDocument(pdf);
    }).catch(() => {
      if (!controller.signal.aborted) setStatus('error');
    });
    return () => {
      resize.disconnect();
      cancelAnimationFrame(frame);
      controller.abort();
      reader.setDocument(null);
      viewer.current = null;
      task.destroy().catch(() => {});
    };
  }, [url]);

  return (
    <div className="relative min-h-0 flex-1 bg-slate-200 dark:bg-slate-950">
      <div ref={container} tabIndex={0} role="region" aria-label={title}
        className="absolute inset-0 overflow-auto overscroll-contain [scrollbar-gutter:stable]">
        <div className="pdfViewer" />
      </div>
      {status === 'loading' && <p role="status" className="pointer-events-none absolute inset-x-0 top-4 text-center text-sm text-slate-600 dark:text-slate-300">Opening PDF…</p>}
      {status === 'error' && (
        <p className="absolute inset-x-0 top-4 px-4 text-center text-sm text-slate-700 dark:text-slate-200">
          This PDF needs an external reader. <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold underline">Open PDF</a>
        </p>
      )}
    </div>
  );
}
