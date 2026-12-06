import { useEffect, useRef, useState } from "react";
import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from "pdfjs-dist";
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
GlobalWorkerOptions.workerSrc = worker;
export default function Preview({ url }: { url: string }) {
  const target = useRef<HTMLDivElement>(null);
  const [document, setDocument] = useState<PDFDocumentProxy>();
  const [pageNumber, setPageNumber] = useState(1);
  const [status, setStatus] = useState("Loading PDF…");
  useEffect(() => {
    let cancelled = false;
    const task = getDocument({ url });
    setDocument(undefined);
    setPageNumber(1);
    setStatus("Loading PDF…");
    void task.promise
      .then((doc) => {
        if (!cancelled) {
          setDocument(doc);
          setStatus(`${doc.numPages} pages ready to review.`);
        }
      })
      .catch(() => {
        if (!cancelled)
          setStatus(
            "Preview unavailable. Open the full-size PDF to review it.",
          );
      });
    return () => {
      cancelled = true;
      void task.destroy();
    };
  }, [url]);
  useEffect(() => {
    if (!document) return;
    let cancelled = false;
    let rendering:
      | ReturnType<Awaited<ReturnType<PDFDocumentProxy["getPage"]>>["render"]>
      | undefined;
    setStatus("Rendering preview…");
    void (async () => {
      const page = await document.getPage(pageNumber);
      if (cancelled) return;
      const viewport = page.getViewport({ scale: 1.2 });
      const canvas = window.document.createElement("canvas");
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.setAttribute("role", "img");
      canvas.setAttribute(
        "aria-label",
        `PDF page ${pageNumber} of ${document.numPages}. Use the full-size PDF link for accessible text.`,
      );
      target.current?.replaceChildren(canvas);
      rendering = page.render({ canvas, viewport });
      await rendering.promise;
      if (!cancelled)
        setStatus(
          `${document.numPages} page${document.numPages === 1 ? "" : "s"} ready to review.`,
        );
    })().catch(() => {
      if (!cancelled)
        setStatus("Preview unavailable. Open the full-size PDF to review it.");
    });
    return () => {
      cancelled = true;
      rendering?.cancel();
    };
  }, [document, pageNumber]);
  return (
    <>
      <p className="hint" role="status">
        {status}
      </p>
      {document && document.numPages > 1 && (
        <div className="preview-navigation" aria-label="PDF pages">
          <button
            disabled={pageNumber === 1}
            onClick={() => setPageNumber((n) => n - 1)}
          >
            Previous page
          </button>
          <span>
            Page {pageNumber} of {document.numPages}
          </span>
          <button
            disabled={pageNumber === document.numPages}
            onClick={() => setPageNumber((n) => n + 1)}
          >
            Next page
          </button>
        </div>
      )}
      <div
        ref={target}
        className="pdf-pages"
        aria-label="Score sheets PDF preview"
      />
    </>
  );
}
