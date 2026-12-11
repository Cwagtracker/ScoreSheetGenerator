import type { makePdf } from "./exports";
import type { makeBatchPdf } from "./batch";
import type { makeVideoPdf } from "./videoPdf";
export function runPdfJob(
  kind: "single" | "batch" | "video",
  args: unknown[],
  signal?: AbortSignal,
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Cancelled", "AbortError"));
      return;
    }
    let worker: Worker;
    try {
      worker = new Worker(new URL("./pdfWorker.ts", import.meta.url), {
        type: "module",
      });
    } catch {
      reject(
        Error(
          "The PDF worker could not start. Please try a current browser and reload the page.",
        ),
      );
      return;
    }
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
      signal?.removeEventListener("abort", abort);
    };
    const abort = () => {
      finish();
      reject(new DOMException("Cancelled", "AbortError"));
    };
    const timer = setTimeout(() => {
      finish();
      reject(
        Error(
          "PDF creation took too long. Please try fewer participants or classes at once.",
        ),
      );
    }, 120000);
    signal?.addEventListener("abort", abort, { once: true });
    worker.onmessage = (event) => {
      finish();
      if (event.data.error) reject(Error(event.data.error));
      else resolve(event.data.bytes);
    };
    worker.onerror = () => {
      finish();
      reject(
        Error(
          "The PDF generator could not load. Please reload the page and try again.",
        ),
      );
    };
    try {
      worker.postMessage({ kind, args });
    } catch (error) {
      finish();
      reject(error);
    }
  });
}
export const makePdfInWorker = (...args: Parameters<typeof makePdf>) =>
  runPdfJob("single", args);
export const makeBatchPdfInWorker = (
  ...args: Parameters<typeof makeBatchPdf>
) => runPdfJob("batch", args);
export const makeVideoPdfInWorker = (
  ...args: Parameters<typeof makeVideoPdf>
) => runPdfJob("video", args);
