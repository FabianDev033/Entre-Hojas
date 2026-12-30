import FadeInImage from "./FadeInImage";

interface GalleryPhotoProps {
  src: string | undefined;
  alt: string;
  /** Recorte con fondo transparente (las miniaturas de la tienda): va sobre el color de la página. */
  cutout?: boolean;
  /** Lo primero que se ve de la página: se pide antes que lo demás. */
  priority?: boolean;
  onClick?: () => void;
}

/**
 * Foto de una galería deslizable. Se ve siempre entera, sea cuadrada, vertical
 * u horizontal: lo que sobra del recuadro se rellena con la misma foto desenfocada.
 * Los recortes no llevan ese relleno, porque se vería a través de la planta.
 */
export default function GalleryPhoto({ src, alt, cutout = false, priority = false, onClick }: GalleryPhotoProps) {
  return (
    <div
      onClick={onClick}
      className={`relative h-full w-full shrink-0 snap-center overflow-hidden ${cutout ? "bg-bg-light" : ""} ${onClick ? "cursor-zoom-in" : ""}`}>
      {!cutout && (
        <FadeInImage
          src={src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full scale-110 object-cover blur-lg"
        />
      )}
      <FadeInImage
        src={src}
        alt={alt}
        fetchPriority={priority ? "high" : undefined}
        className="relative h-full w-full object-contain pb-(--photo-covered,0px)"
      />
    </div>
  );
}
