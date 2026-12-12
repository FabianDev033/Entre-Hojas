import { useLayoutEffect, useRef, useState, type ImgHTMLAttributes } from "react";

/**
 * Imagen que aparece con un fundido cuando termina de bajar, en vez de
 * dibujarse a pedazos. Si ya estaba en caché se muestra directo.
 */
export default function FadeInImage({
  className = "",
  style,
  onLoad,
  onError,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  const ref = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);

  useLayoutEffect(() => {
    if (ref.current?.complete) setLoaded(true);
  }, [props.src]);

  return (
    <img
      {...props}
      ref={ref}
      onLoad={(event) => {
        setLoaded(true);
        onLoad?.(event);
      }}
      onError={(event) => {
        setLoaded(true);
        onError?.(event);
      }}
      // El estilo en línea gana a las clases de opacidad que traiga className.
      style={loaded ? style : { ...style, opacity: 0 }}
      className={`transition-opacity duration-300 ease-out ${className}`}
    />
  );
}
