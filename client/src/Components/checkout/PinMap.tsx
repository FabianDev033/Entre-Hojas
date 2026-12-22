import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { loadGoogleMaps, type GoogleMap, type LatLngLiteral } from "../../utils/googleMaps";

declare global {
  interface Window {
    /** Google la llama si la clave es inválida o no tiene la API habilitada. */
    gm_authFailure?: () => void;
  }
}

type PinMapProps = {
  /** Dónde está el pin (o el centro de la ciudad si todavía no hay pin). */
  center: LatLngLiteral;
  /** Si el cliente ya marcó un punto. Sin pin, el marcador se ve apagado. */
  hasPin: boolean;
  /** Cambia cada vez que el centro viene de afuera (búsqueda, GPS, cambio de ciudad). */
  recenterKey: number;
  onPick: (position: LatLngLiteral) => void;
  onUnavailable: () => void;
};

/**
 * Mapa con el pin fijo en el medio: el cliente arrastra el mapa (o toca un punto)
 * y el pin queda donde está su casa. Es el patrón de las apps de delivery y
 * anda bien con el dedo. Solo carga el mapa (Dynamic Maps): mover el pin no
 * hace llamadas extra a Google, así que no suma costo.
 */
export default function PinMap({ center, hasPin, recenterKey, onPick, onUnavailable }: PinMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<GoogleMap | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  // Últimos callbacks/centro sin reiniciar el mapa en cada render.
  const latest = useRef({ center, hasPin, onPick, onUnavailable });
  useLayoutEffect(() => {
    latest.current = { center, hasPin, onPick, onUnavailable };
  });

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    let isMounted = true;
    const listeners: Array<{ remove: () => void }> = [];
    const previousAuthFailure = window.gm_authFailure;
    window.gm_authFailure = () => {
      previousAuthFailure?.();
      if (isMounted) latest.current.onUnavailable();
    };

    loadGoogleMaps()
      .then((google) => {
        if (!isMounted) return;
        const map = new google.maps.Map(element, {
          center: latest.current.center,
          zoom: latest.current.hasPin ? 17 : 13,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: "greedy",
        });
        mapRef.current = map;
        const pickCenter = () => {
          const position = map.getCenter();
          if (position) latest.current.onPick({ lat: position.lat(), lng: position.lng() });
        };
        listeners.push(
          map.addListener("dragstart", () => setIsDragging(true)),
          map.addListener("dragend", () => {
            setIsDragging(false);
            pickCenter();
          }),
          map.addListener("click", (event) => {
            if (!event?.latLng) return;
            const position = { lat: event.latLng.lat(), lng: event.latLng.lng() };
            map.panTo(position);
            if ((map.getZoom() ?? 0) < 16) map.setZoom(17);
            latest.current.onPick(position);
          }),
        );
        setIsLoading(false);
      })
      .catch(() => {
        if (isMounted) latest.current.onUnavailable();
      });

    return () => {
      isMounted = false;
      listeners.forEach((listener) => listener.remove());
      window.gm_authFailure = previousAuthFailure;
      mapRef.current = null;
    };
  }, []);

  // Búsqueda, GPS o cambio de ciudad: lleva el mapa al punto nuevo.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterKey === 0) return;
    map.panTo(latest.current.center);
    map.setZoom(latest.current.hasPin ? 17 : 13);
  }, [recenterKey]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-bg-dark">
      <div ref={containerRef} className="h-full w-full" aria-label="Mapa para marcar tu casa" />
      {isLoading && <div className="skeleton absolute inset-0" aria-hidden="true" />}
      {/* Pin fijo en el centro: la punta toca el punto elegido. */}
      <div
        className={`pointer-events-none absolute left-1/2 top-1/2 flex -translate-x-1/2 flex-col items-center transition-all duration-200 ${
          isDragging ? "-translate-y-[calc(100%+12px)]" : "-translate-y-full"
        } ${hasPin || isDragging ? "opacity-100" : "opacity-60"}`}
        aria-hidden="true">
        <svg viewBox="0 0 32 40" className="h-10 w-8 drop-shadow-md">
          <path
            d="M16 1C8 1 2 7 2 15c0 10 14 24 14 24s14-14 14-24C30 7 24 1 16 1Z"
            className="fill-primary-dark stroke-bg-light"
            strokeWidth="2"
          />
          <circle cx="16" cy="15" r="5" className="fill-bg-light" />
        </svg>
      </div>
      <span
        className={`pointer-events-none absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/30 transition-transform ${
          isDragging ? "scale-150" : "scale-100"
        }`}
        aria-hidden="true"
      />
    </div>
  );
}
