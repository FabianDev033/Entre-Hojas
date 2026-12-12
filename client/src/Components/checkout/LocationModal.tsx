import { useCallback, useEffect, useRef, useState } from "react";
import { Close, Location, Search } from "../../assets/icons";
import {
  getDeliveryCityFromAddress,
  getDeliveryCityFromCoordinates,
  getMapQuery,
  type SavedLocation,
} from "../../utils/location";
import {
  attachAddressAutocomplete,
  geocodeAddress,
  type GeocodedAddress,
} from "../../utils/googleMaps";

type LocationModalProps = {
  initialLocation: SavedLocation | null;
  onClose: () => void;
  onSave: (location: SavedLocation) => void;
};

const DEFAULT_MAP_QUERY = "-33.6757,-65.4617";

export default function LocationModal({
  initialLocation,
  onClose,
  onSave,
}: LocationModalProps) {
  const [address, setAddress] = useState(initialLocation?.address ?? "");
  const [details, setDetails] = useState(initialLocation?.details ?? "");
  const [mapQuery, setMapQuery] = useState(
    initialLocation ? getMapQuery(initialLocation) : DEFAULT_MAP_QUERY,
  );
  const [coordinates, setCoordinates] = useState<
  Partial<Pick<SavedLocation, "latitude" | "longitude">>
>(
  initialLocation
    ? {
        latitude: initialLocation.latitude,
        longitude: initialLocation.longitude,
      }
    : {},
);
  const [error, setError] = useState("");
  const [isLocating, setIsLocating] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const addressInputRef = useRef<HTMLInputElement>(null);

  const selectGeocodedAddress = useCallback((result: GeocodedAddress) => {
    const deliveryCity = getDeliveryCityFromCoordinates(
      result.latitude,
      result.longitude,
    );

    if (!deliveryCity) {
      setCoordinates({});
      setError("Por ahora solo hacemos envíos en Villa Mercedes y San Luis.");
      return;
    }

    setAddress(result.formattedAddress);
    setCoordinates({
      latitude: result.latitude,
      longitude: result.longitude,
    });
    setMapQuery(`${result.latitude},${result.longitude}`);
    setError("");
  }, []);

  useEffect(() => {
    const input = addressInputRef.current;
    if (!input) return;

    let removeAutocomplete: (() => void) | undefined;
    let isMounted = true;

    void attachAddressAutocomplete(input, selectGeocodedAddress)
      .then((remove) => {
        if (isMounted) removeAutocomplete = remove;
        else remove();
      })
      .catch(() => {
        // La búsqueda manual mantiene una explicación más útil si Google no carga.
      });

    return () => {
      isMounted = false;
      removeAutocomplete?.();
    };
  }, [selectGeocodedAddress]);

  const showTypedAddress = async () => {
    const trimmedAddress = address.trim();
    if (!trimmedAddress) {
      setError("Escribí una dirección para mostrarla en el mapa.");
      return;
    }

    if (!getDeliveryCityFromAddress(trimmedAddress)) {
      setError("Por ahora solo hacemos envíos en Villa Mercedes y San Luis.");
      return;
    }

    setIsSearching(true);
    setError("");

    try {
      const result = await geocodeAddress(trimmedAddress);
      selectGeocodedAddress(result);
    } catch (searchError) {
      setCoordinates({});
      setError(
        searchError instanceof Error
          ? searchError.message
          : "No pudimos buscar esa dirección. Intentá nuevamente.",
      );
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
        const deliveryCity = getDeliveryCityFromCoordinates(
          coords.latitude,
          coords.longitude,
        );
        if (!deliveryCity) {
          setError("Por ahora solo hacemos envíos en Villa Mercedes y San Luis.");
          setIsLocating(false);
          return;
        }

        const nextCoordinates = {
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        setCoordinates(nextCoordinates);
        setAddress(`Ubicación actual, ${deliveryCity}`);
        setMapQuery(getMapQuery({ address: "", ...nextCoordinates }));
        setIsLocating(false);
      },
      () => {
        setError("No pudimos obtener tu ubicación. Revisá los permisos del navegador.");
        setIsLocating(false);
      },
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const saveSelectedLocation = () => {
    if (
      coordinates.latitude === undefined ||
      coordinates.longitude === undefined
    ) {
      setError("Primero ubicá la dirección en el mapa.");
      return;
    }

    const city = getDeliveryCityFromCoordinates(
      coordinates.latitude,
      coordinates.longitude,
    );

    if (!city) {
      setError(
        "Por ahora solo hacemos envíos en Villa Mercedes y San Luis.",
      );
      return;
    }

    onSave({
      city,
      address: address.trim(),
      details: details.trim() || undefined,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
      updatedAt: new Date().toISOString(),
    });
  };

  const mapUrl = `https://www.google.com/maps?output=embed&q=${encodeURIComponent(mapQuery)}`;

  return (
    <div
      className="fixed inset-0 z-30 animate-fade-in backdrop-blur-[1px] bg-black/75 flex flex-col justify-end"
      onClick={onClose}
      role="presentation"
    >
      <div
        className="relative mx-auto h-[min(83.333svh,52rem)] w-full max-w-3xl animate-sheet-up overflow-y-auto bg-bg-dark flex flex-col gap-4 items-center rounded-t-md sm:rounded-t-xl pb-5"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-modal-title"
      >
        <button
          className="absolute -top-8 right-2 cursor-pointer"
          onClick={onClose}
          aria-label="Cerrar selector de ubicación"
        >
          <Close className="text-bg" />
        </button>
        <section className="mt-4 w-11/12 flex flex-col gap-3 text-black font-normal">
          <h2 id="location-modal-title" className="font-Outfit text-lg">
            Elegí tu ubicación
          </h2>
          <div className="h-52 w-full overflow-hidden rounded-sm shadow-md bg-alt-faded/20">
            <iframe
              className="h-full w-full border-0"
              title="Mapa de la ubicación seleccionada"
              src={mapUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
          
          <form
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void showTypedAddress();
            }}>
            <label className="relative flex items-center flex-1">
              <Location className="absolute left-3 h-5" />
              <input
                type="text"
                ref={addressInputRef}
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
                  setCoordinates({});
                }}
                placeholder="Calle, número, ciudad"
                className="font-Manrope font-light text-sm border border-alt-faded rounded-sm focus:outline-none h-10 pl-10 w-full shadow-sm"
              />
            </label>
          </form>
          <button
            type="button"
            onClick={() => void showTypedAddress()}
            className="flex h-10 items-center justify-center gap-2 rounded-sm bg-primary-dark/35 px-3 font-Manrope text-lg font-medium text-primary-dark shadow-sm disabled:cursor-wait disabled:opacity-70"
            disabled={isSearching}>
            {isSearching ? "Buscando..." : "Buscar"}
            <Search className="size-6 text-primary-dark" />
          </button>
          <button
            type="button"
            onClick={useCurrentLocation}
            className="min-h-10 rounded-sm border border-primary-dark/30 px-3 font-Manrope text-sm font-medium text-primary-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-dark disabled:cursor-wait disabled:opacity-70"
            disabled={isLocating}>
            {isLocating ? "Obteniendo ubicación..." : "Usar mi ubicación actual"}
          </button>
          {error && <p className="font-Manrope text-xs text-red-700">{error}</p>}
          <p className="font-Manrope text-xs text-black/60">
            Hacemos envíos únicamente en Villa Mercedes y San Luis.
          </p>
        </section>
        <section className="w-11/12 flex flex-col gap-3">
          <label className="flex flex-col gap-1 font-Outfit text-lg text-black">
            Detalles opcionales
            <textarea
              value={details}
              onChange={(event) => setDetails(event.target.value)}
              placeholder="Ej.: departamento, piso, entre calles o indicaciones de entrega"
              className="min-h-10 resize-y rounded-sm border border-alt-faded px-3 py-2 font-Manrope text-sm font-light shadow-sm focus:outline-none"
              maxLength={250}
            />
          </label>
          <button
            type="button"
            className="h-10 rounded-sm bg-primary-dark text-white font-Manrope text-sm cursor-pointer shadow-md"
            onClick={saveSelectedLocation}
          >
            Guardar ubicación
          </button>
        </section>
      </div>
    </div>
  );
}
