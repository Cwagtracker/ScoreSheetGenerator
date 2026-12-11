import { afterEach, expect, it, vi } from "vitest";
import { runPdfJob } from "./pdfJobs";
class TestWorker {
  static instances: TestWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    TestWorker.instances.push(this);
  }
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  TestWorker.instances = [];
});
it("terminates abandoned preview work when the course changes", async () => {
  vi.stubGlobal("Worker", TestWorker);
  const controller = new AbortController();
  const job = runPdfJob("single", [], controller.signal);
  const rejected = expect(job).rejects.toMatchObject({ name: "AbortError" });
  controller.abort();
  await rejected;
  expect(TestWorker.instances[0].terminate).toHaveBeenCalledOnce();
});
it("reports worker failures without blocking the app and cleans up", async () => {
  vi.stubGlobal("Worker", TestWorker);
  const job = runPdfJob("video", []);
  const rejected = expect(job).rejects.toThrow("could not load");
  TestWorker.instances[0].onerror?.();
  await rejected;
  expect(TestWorker.instances[0].terminate).toHaveBeenCalledOnce();
});
it("times out a stuck PDF job and stops its worker", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", TestWorker);
  const job = runPdfJob("batch", []);
  const rejected = expect(job).rejects.toThrow("took too long");
  await vi.advanceTimersByTimeAsync(120000);
  await rejected;
  expect(TestWorker.instances[0].terminate).toHaveBeenCalledOnce();
});
