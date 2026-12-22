import { lazy, Suspense } from "react";
import type { ImageViewerProps } from "./ImageViewer";

const ImageViewer = lazy(() => import("./ImageViewer"));

/** Igual que ImageViewer, pero el código del visor baja recién al abrirlo. */
export default function LazyImageViewer(props: ImageViewerProps) {
  if (props.index === null) return null;
  return (
    <Suspense fallback={null}>
      <ImageViewer {...props} />
    </Suspense>
  );
}
