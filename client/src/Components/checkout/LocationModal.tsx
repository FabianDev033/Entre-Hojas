import { useCallback, useEffect, useRef, useState } from "react";
import { Location, Search } from "../../assets/icons";
import DetailSheet from "../plantDetail/DetailSheet";
import PinMap from "./PinMap";
import {
  DELIVERY_CITIES,
  getDeliveryCityFromCoordinates,
  type DeliveryCity,
  type SavedLocation,
} from "../../utils/location";
import {
  attachAddressAutocomplete,
  geocodeAddress,
  type GeocodedAddress,
  type LatLngLiteral,
} from "../../utils/googleMaps";

type LocationModalProps = {
  initialLocation: SavedLocation | null;
  onClose: () => void;
  onSave: (location: SavedLocation) => void;
};

const OUT_OF_AREA = "Ese punto queda fuera de la zona de envío (Villa Mercedes y San Luis).";

function cityCenter(city: DeliveryCity): LatLngLiteral {
  const found = DELIVERY_CITIES.find(({ name }) => name === city) ?? DELIVERY_CITIES[0];
  return { lat: found.latitude, lng: found.longitude };
}

/** "Guayaquil 66, D5732 Villa Mercedes, San Luis, Argentina" → "Guayaquil 66". */
function streetPart(formattedAddress: string): string {
  return formattedAddress.split(",")[0]?.trim() ?? "";
}

/**
 * Dónde entregamos. Tres partes, de la más a la menos importante:
 * 1. la ciudad, 2. el pin en el mapa (opcional, para barrios sin calles con nombre
 * el pin es lo que más sirve) y 3. la dirección o referencia escrita, que se guarda tal cual.
 */
export default function LocationModal({ initialLocation, onClose, onSave }: LocationModalProps) {
  const initialPin =
    initialLocation?.latitude != null && initialLocation.longitude != null
      ? { lat: initialLocation.latitude, lng: initialLocation.longitude }
      : null;
  const [city, setCity] = useState<DeliveryCity>(initialLocation?.city ?? "Villa Mercedes");
  const [pin, setPin] = useState<LatLngLiteral | null>(initialPin);
  const [mapCenter, setMapCenter] = useState<LatLngLiteral>(initialPin ?? cityCenter(city));
  const [recenterKey, setRecenterKey] = useState(0);
  const [mapUnavailable, setMapUnavailable] = useState(false);
  const [address, setAddress] = useState(initialLocation?.address ?? "");
  const [details, setDetails] = useState(initialLocation?.details ?? "");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const moveTo = useCallback((position: LatLngLiteral, withPin: boolean) => {
    setMapCenter(position);
    setPin(withPin ? position : null);
    setRecenterKey((key) => key + 1);
  }, []);

  /** Punto elegido en el mapa (arrastre o toque). */
  const pickPoint = useCallback((position: LatLngLiteral) => {
    const pointCity = getDeliveryCityFromCoordinates(position.lat, position.lng);
    setMapCenter(position);
    if (!pointCity) {
      setPin(null);
      setError(OUT_OF_AREA);
      return;
    }
    setPin(position);
    setCity(pointCity);
    setError("");
  }, []);

  const selectSearchResult = useCallback(
    (result: GeocodedAddress) => {
      const resultCity = getDeliveryCityFromCoordinates(result.latitude, result.longitude);
      if (!resultCity) {
        setError(OUT_OF_AREA);
        return;
      }
      setCity(resultCity);
      moveTo({ lat: result.latitude, lng: result.longitude }, true);
      // Si todavía no escribió la dirección, la completamos con la calle encontrada.
      setAddress((current) => (current.trim() ? current : streetPart(result.formattedAddress)));
      setError("");
    },
    [moveTo],
  );

  useEffect(() => {
    const input = searchInputRef.current;
    if (!input || mapUnavailable) return;
    let removeAutocomplete: (() => void) | undefined;
    let isMounted = true;
    void attachAddressAutocomplete(input, selectSearchResult)
      .then((remove) => {
        if (isMounted) removeAutocomplete = remove;
        else remove();
      })
      .catch(() => {
        // Sin autocompletado igual se puede buscar con el botón o mover el mapa.
      });
    return () => {
      isMounted = false;
      removeAutocomplete?.();
    };
  }, [selectSearchResult, mapUnavailable]);

  const searchTyped = async () => {
    const query = search.trim();
    if (!query) return;
    setIsSearching(true);
    setError("");
    try {
      selectSearchResult(await geocodeAddress(`${query}, ${city}, San Luis`));
    } catch {
      setError("No la encontramos. Mové el mapa hasta tu casa o escribí la dirección abajo.");
    } finally {
      setIsSearching(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Este dispositivo no permite obtener la ubicación actual.");
      return;
    }
    setIsLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setIsLocating(false);
        const position = { lat: coords.latitude, lng: coords.longitude };
        const pointCity = getDeliveryCityFromCoordinates(position.lat, position.lng);
        if (!pointCity) {
          setError(OUT_OF_AREA);
          return;
        }
        setCity(pointCity);
        moveTo(position, true);
      },
      () => {
        setIsLocating(false);
        setError("No pudimos obtener tu ubicación. Revisá los permisos del navegador.");
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const chooseCity = (next: DeliveryCity) => {
    if (next === city) return;
    setCity(next);
    setError("");
    // El pin de la otra ciudad ya no sirve.
    moveTo(cityCenter(next), false);
  };

  const save = () => {
    const trimmed = address.trim();
    if (!trimmed) {
      setError("Escribí tu dirección o una referencia, por ejemplo: Mzna 4522 casa 18, B° Feliciano.");
      return;
    }
    onSave({
      city,
      address: trimmed,
      details: details.trim() || undefined,
      latitude: pin?.lat,
      longitude: pin?.lng,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <DetailSheet
      wide
      title="¿Dónde te lo llevamos?"
      subtitle="Hacemos envíos en Villa Mercedes y San Luis."
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-2">
          {error && (
            <p className="font-Manrope text-sm text-cancel" role="alert">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={save}
            className="h-12 w-full cursor-pointer rounded-lg bg-primary-dark font-Outfit text-lg text-bg-light shadow-sm hover:bg-primary-darkest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
            Guardar dirección
          </button>
        </div>
      }>
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-6">
        <section className="flex flex-col gap-3" aria-label="Marcá tu casa en el mapa">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Ciudad">
            {DELIVERY_CITIES.map(({ name }) => (
              <button
                key={name}
                type="button"
                role="radio"
                aria-checked={city === name}
                onClick={() => chooseCity(name)}
                className={`h-10 cursor-pointer rounded-full border font-Outfit text-base transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark ${
                  city === name
                    ? "border-primary-dark bg-primary-dark text-bg-light"
                    : "border-black/15 bg-bg-light text-black/70 hover:bg-bg-dark"
                }`}>
                {name}
              </button>
            ))}
          </div>

          {mapUnavailable ? (
            <div className="flex flex-col gap-3 rounded-xl bg-bg-dark p-4 font-Manrope text-sm text-black/70">
              <p>
                No pudimos cargar el mapa. Podés guardar la dirección igual: con la referencia te encontramos y te
                escribimos por WhatsApp si hace falta.
              </p>
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={isLocating}
                className="flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-primary-dark/30 font-Outfit text-base text-primary-dark disabled:cursor-wait disabled:opacity-70">
                <Location className="h-5 w-4 [&_path]:fill-current" />
                {isLocating ? "Obteniendo ubicación..." : pin ? "Ubicación guardada ✓" : "Usar mi ubicación actual"}
              </button>
            </div>
          ) : (
            <>
              <form
                className="relative flex items-center"
                onSubmit={(event) => {
                  event.preventDefault();
                  void searchTyped();
                }}>
                <Search className="pointer-events-none absolute left-3 size-5 text-alt-dark" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar calle o lugar (opcional)"
                  aria-label="Buscar calle o lugar en el mapa"
                  className="h-11 w-full rounded-full border border-black/15 bg-bg-dark pl-10 pr-24 font-Manrope text-sm text-black outline-none placeholder:text-black/50 focus-visible:border-primary-dark focus-visible:ring-2 focus-visible:ring-primary-dark/25"
                />
                <button
                  type="submit"
                  disabled={isSearching || !search.trim()}
                  className="absolute right-1 h-9 cursor-pointer rounded-full bg-primary-dark/15 px-4 font-Outfit text-sm text-primary-dark disabled:cursor-default disabled:opacity-50">
                  {isSearching ? "Buscando..." : "Buscar"}
                </button>
              </form>

              <div className="relative h-64 overflow-hidden rounded-xl border border-black/10 sm:h-72 lg:h-80">
                <PinMap
                  center={mapCenter}
                  hasPin={pin !== null}
                  recenterKey={recenterKey}
                  onPick={pickPoint}
                  onUnavailable={() => setMapUnavailable(true)}
                />
                <p className="pointer-events-none absolute inset-x-3 top-3 mx-auto w-fit rounded-full bg-bg-light/95 px-3 py-1 text-center font-Manrope text-xs text-black/80 shadow-sm">
                  {pin ? "Pin marcado. Podés ajustarlo moviendo el mapa." : "Mové el mapa o tocá tu casa para marcarla"}
                </p>
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  disabled={isLocating}
                  className="absolute bottom-3 left-3 flex h-10 cursor-pointer items-center gap-2 rounded-full bg-bg-light px-4 font-Outfit text-sm text-primary-dark shadow-md disabled:cursor-wait disabled:opacity-70">
                  <Location className="h-4 w-3 [&_path]:fill-current" />
                  {isLocating ? "Buscando..." : "Mi ubicación"}
                </button>
              </div>
              {pin && (
                <button
                  type="button"
                  onClick={() => moveTo(cityCenter(city), false)}
                  className="w-fit cursor-pointer font-Manrope text-xs text-black/60 underline underline-offset-4 hover:text-black">
                  Quitar pin
                </button>
              )}
            </>
          )}
        </section>

        <section className="flex flex-col gap-4" aria-label="Dirección escrita">
          <label className="flex flex-col gap-1">
            <span className="font-Outfit text-base text-black">Dirección o referencia</span>
            <input
              type="text"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              maxLength={150}
              autoComplete="street-address"
              placeholder="Ej.: Mzna 4522 casa 18, B° Feliciano"
              className="h-11 rounded-lg border border-black/15 bg-bg-dark px-3 font-Manrope text-sm text-black outline-none placeholder:text-black/45 focus-visible:border-primary-dark focus-visible:ring-2 focus-visible:ring-primary-dark/25"
            />
            <span className="font-Manrope text-xs font-light text-black/60">
              Escribila como la conocés: calle y número, o manzana, casa y barrio.
            </span>
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-Outfit text-base text-black">
              Indicaciones <span className="font-Manrope text-xs font-light text-black/60">(opcional)</span>
            </span>
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              maxLength={250}
              rows={2}
              placeholder="Ej.: portón verde, al lado del kiosco"
              className="min-h-20 resize-none rounded-lg border border-black/15 bg-bg-dark px-3 py-2 font-Manrope text-sm text-black outline-none placeholder:text-black/45 focus-visible:border-primary-dark focus-visible:ring-2 focus-visible:ring-primary-dark/25"
            />
          </label>
          <p className="flex items-start gap-2 rounded-lg bg-primary/20 px-3 py-2 font-Manrope text-xs text-primary-darkest">
            <Location className="mt-0.5 h-4 w-3 shrink-0 [&_path]:fill-current" aria-hidden="true" />
            {pin
              ? "Con el pin el repartidor llega directo a tu casa."
              : "El pin es opcional, pero ayuda mucho si tu barrio no tiene calles con nombre."}
          </p>
        </section>
      </div>
    </DetailSheet>
  );
}
