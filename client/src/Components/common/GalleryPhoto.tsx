import FadeInImage from "./FadeInImage";

interface GalleryPhotoProps {
  src: string | undefined;
  alt: string;
  onClick?: () => void;
}

/**
 * Foto de una galería deslizable. Se ve siempre entera, sea cuadrada, vertical
 * u horizontal: lo que sobra del recuadro se rellena con la misma foto desenfocada.
 */
export default function GalleryPhoto({ src, alt, onClick }: GalleryPhotoProps) {
  return (
    <div
      onClick={onClick}
      className={`relative h-full w-full shrink-0 snap-center overflow-hidden ${onClick ? "cursor-zoom-in" : ""}`}>
      <FadeInImage
        src={src}
        alt=""
        aria-hidden="true"
        className="absolute inset-0 h-full w-full scale-110 object-cover blur-xl"
      />
      <FadeInImage src={src} alt={alt} className="relative h-full w-full object-contain" />
    </div>
  );
}
