import React, { useEffect, useRef, useState } from 'react';
import { getDocument, GlobalWorkerOptions, PDFDataRangeTransport } from 'pdfjs-dist/legacy/build/pdf.mjs';
import workerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { EventBus, PDFViewer } from 'pdfjs-dist/legacy/web/pdf_viewer.mjs';
import 'pdfjs-dist/legacy/web/pdf_viewer.css';

GlobalWorkerOptions.workerSrc = workerUrl;
const resources = `${import.meta.env.BASE_URL}${import.meta.env.DEV ? 'node_modules/pdfjs-dist' : 'pdf-resources'}/`;
const CHUNK = 512 * 1024;
const MAX_REQUEST = 2 * 1024 * 1024; // the server sends at most 4 MB per request

const fetchRange = async (url, begin, end, headers, signal) => {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { ...headers, Range: `bytes=${begin}-${end - 1}` }, signal });
      if (res.status !== 206) throw new Error(`HTTP ${res.status}`);
      const piece = new Uint8Array(await res.arrayBuffer());
      if (piece.length !== end - begin) throw new Error('Incomplete piece');
      return piece;
    } catch (err) {
      if (signal.aborted || attempt >= 2) throw err;
      await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
    }
  }
};

// Loads only the parts of a large PDF the reader needs, with Range requests of at most MAX_REQUEST.
const rangeTransport = (url, length, headers, signal, onFail) => {
  const transport = new PDFDataRangeTransport(length, null);
  transport.requestDataRange = (begin, end) => {
    for (let start = begin; start < end; start += MAX_REQUEST) {
      const stop = Math.min(end, start + MAX_REQUEST);
      fetchRange(url, start, stop, headers, signal)
        .then((piece) => !signal.aborted && transport.onDataRange(start, piece))
        .catch(() => !signal.aborted && onFail());
    }
  };
  return transport;
};

/**
 * Reads a PDF inside the app. `length` (bytes) loads it in pieces, sending `headers` with each
 * request. `failMessage` replaces the
 * "Open PDF" link on errors, for files students must only read here (Drive notes). `readOnly`
 * turns off the page menu (save/share image) and text selection (the phone's Share button).
 */
export default function PdfNoteReader({ url, length, headers, title, zoom, failMessage, readOnly = false }) {
  const container = useRef(null);
  const viewer = useRef(null);
  const zoomPercent = useRef(zoom);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);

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
    setStatus('loading');
    const fail = () => setStatus('error');
    const task = getDocument({
      ...(length ? { range: rangeTransport(url, length, headers, controller.signal, fail), rangeChunkSize: CHUNK, disableAutoFetch: true } : { url }),
      cMapUrl: resources + 'cmaps/', cMapPacked: true,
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
  }, [url, length, attempt]);

  return (
    <div className="relative min-h-0 flex-1 bg-slate-200 dark:bg-slate-950">
      <div ref={container} tabIndex={0} role="region" aria-label={title}
        onContextMenu={readOnly ? (e) => e.preventDefault() : undefined}
        className={`absolute inset-0 overflow-auto overscroll-contain [scrollbar-gutter:stable] ${readOnly ? 'select-none [-webkit-touch-callout:none]' : ''}`}>
        <div className="pdfViewer" />
      </div>
      {status === 'loading' && <p role="status" className="pointer-events-none absolute inset-x-0 top-4 text-center text-sm text-slate-600 dark:text-slate-300">Opening PDF…</p>}
      {status === 'error' && (failMessage ? (
        <div role="alert" className="absolute inset-x-0 top-4 px-4 text-center text-sm text-slate-700 dark:text-slate-200">
          <p>{failMessage}</p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-2 rounded-lg bg-white px-3 py-1.5 font-bold text-slate-800 shadow-sm hover:bg-slate-50 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700">Try again</button>
        </div>
      ) : (
        <p className="absolute inset-x-0 top-4 px-4 text-center text-sm text-slate-700 dark:text-slate-200">
          This PDF needs an external reader. <a href={url} target="_blank" rel="noopener noreferrer" className="font-bold underline">Open PDF</a>
        </p>
      ))}
    </div>
  );
}
