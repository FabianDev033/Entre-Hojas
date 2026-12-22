import Lightbox from "yet-another-react-lightbox";
import Zoom from "yet-another-react-lightbox/plugins/zoom";
import Counter from "yet-another-react-lightbox/plugins/counter";
import "yet-another-react-lightbox/styles.css";
import "yet-another-react-lightbox/plugins/counter.css";

export interface ImageViewerProps {
  images: { src: string; alt?: string }[];
  /** Índice de la foto abierta, o null si el visor está cerrado. */
  index: number | null;
  onClose: () => void;
}

/**
 * Visor de fotos a pantalla completa: deslizar entre fotos, pellizcar o doble
 * toque para hacer zoom, arrastrar para moverse y bajar la foto para cerrar.
 * Se carga aparte (React.lazy) para no sumar peso a la primera carga.
 */
export default function ImageViewer({ images, index, onClose }: ImageViewerProps) {
  return (
    <Lightbox
      open={index !== null}
      index={index ?? 0}
      close={onClose}
      slides={images}
      plugins={[Zoom, Counter]}
      carousel={{ finite: images.length <= 1, padding: 0 }}
      controller={{ closeOnPullDown: true, closeOnBackdropClick: true }}
      zoom={{ maxZoomPixelRatio: 3, scrollToZoom: true }}
      counter={{ container: { style: { top: "unset", bottom: 0 } } }}
      render={{
        buttonPrev: images.length <= 1 ? () => null : undefined,
        buttonNext: images.length <= 1 ? () => null : undefined,
      }}
      labels={{
        Previous: "Foto anterior",
        Next: "Foto siguiente",
        Close: "Cerrar",
        "Zoom in": "Acercar",
        "Zoom out": "Alejar",
        Lightbox: "Visor de fotos",
        Carousel: "Fotos",
        Slide: "Foto",
        "{index} of {total}": "{index} de {total}",
      }}
      styles={{ container: { backgroundColor: "rgb(10, 12, 10)" } }}
    />
  );
}
