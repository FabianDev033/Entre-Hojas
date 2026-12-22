import { Whatsapp } from "../../assets/images";
import { whatsappLink } from "../../utils/storeContact";

/** Abre el chat de WhatsApp con la tienda, con el mensaje ya escrito. */
export default function WhatsappButton({ message, className }: { message: string; className: string }) {
  return (
    <a
      href={whatsappLink(message)}
      target="_blank"
      rel="noreferrer"
      className={`items-center justify-center gap-2 rounded-full bg-primary-dark px-6 py-3 font-Manrope text-base text-white transition-colors hover:bg-primary-darkest ${className}`}>
      <img src={Whatsapp} alt="" className="size-5 rounded-full" />
      Escribir por WhatsApp
    </a>
  );
}
