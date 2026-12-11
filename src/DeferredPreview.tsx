import { Component, lazy, Suspense, type ReactNode } from "react";
const Preview = lazy(() => import("./Preview"));
class PreviewBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <p role="status">
        The PDF preview could not load in this browser. You can still download
        your sheets using the PDF download button.
      </p>
    ) : (
      this.props.children
    );
  }
}
export default function DeferredPreview({ url }: { url: string }) {
  return (
    <PreviewBoundary key={url}>
      <Suspense fallback={<p role="status">Loading PDF preview…</p>}>
        <Preview url={url} />
      </Suspense>
    </PreviewBoundary>
  );
}
