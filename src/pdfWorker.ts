import { makePdf } from "./exports";
import { makeBatchPdf } from "./batch";
import { makeVideoPdf } from "./videoPdf";
self.onmessage = async (event: MessageEvent) => {
  try {
    const { kind, args } = event.data;
    let bytes: Uint8Array;
    if (kind === "single")
      bytes = await makePdf(...(args as Parameters<typeof makePdf>));
    else if (kind === "batch")
      bytes = await makeBatchPdf(...(args as Parameters<typeof makeBatchPdf>));
    else if (kind === "video")
      bytes = await makeVideoPdf(...(args as Parameters<typeof makeVideoPdf>));
    else throw Error("Unknown PDF request.");
    self.postMessage({ bytes });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Unable to create PDF.",
    });
  }
};
