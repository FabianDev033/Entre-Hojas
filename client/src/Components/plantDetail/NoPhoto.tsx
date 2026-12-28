import { Plant } from "../../assets/icons";
import { Whatsapp } from "../../assets/images";
import { whatsappLink } from "../../utils/storeContact";

/**
 * Lugar de la foto cuando la planta no tiene. El dibujo es genérico a propósito:
 * la imagen de la familia mostraría otra variedad (un anturio rojo por uno negro).
 */
export default function NoPhoto({ name }: { name: string }) {
  return (
    <div className="relative left-1/2 flex w-screen -translate-x-1/2 flex-col items-center justify-center gap-3 bg-bg-order px-4 pt-16 pb-[calc(1.25rem+var(--photo-covered,0px))] md:left-auto md:aspect-[4/3] md:w-full md:translate-x-0 md:rounded-xl md:p-8 lg:gap-5">
      <Plant aria-hidden="true" className="size-20 text-primary-dark lg:size-32" />
      <a
        href={whatsappLink(`¡Hola! ¿Me mandás una foto de ${name}?`)}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-11 items-center gap-2 rounded-full bg-bg-light px-5 font-Manrope text-base font-semibold text-primary-darkest transition-colors hover:bg-bg-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-darkest">
        <img src={Whatsapp} alt="" className="size-5 rounded-full" />
        Pedir una foto
      </a>
    </div>
  );
}
