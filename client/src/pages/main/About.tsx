import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Whatsapp,
  Instagram,
  Mail,
  Plants1,
  Plants2,
  Plants3,
  Plants4,
  Logo,
} from "../../assets/images";
import { Arrow, Phone, Truck, Wallet } from "../../assets/icons";
import { DevCredit, ImageViewer } from "../../Components/common";
import { whatsappLink } from "../../utils/storeContact";

/** La primera es la portada; en escritorio las dos siguientes la acompañan. */
const photos = [Plants2, Plants4, Plants1, Plants3];

const WHATSAPP_URL = whatsappLink("¡Hola! Tengo una consulta sobre las plantas.");

const steps = [
  {
    icon: <Truck className="size-7" />,
    title: "Envío gratis",
    text: "En Villa Mercedes y San Luis capital.",
  },
  {
    icon: <Phone className="size-5" />,
    title: "Coordinamos por WhatsApp",
    text: "Te escribimos para acordar día y horario.",
  },
  {
    icon: <Wallet className="size-6" />,
    title: "Pagás al recibir",
    text: "En efectivo o por transferencia.",
  },
];

const contacts = [
  { label: "WhatsApp", value: "2657 20-2434", icon: Whatsapp, href: WHATSAPP_URL },
  {
    label: "Instagram",
    value: "Entre.Hojas",
    icon: Instagram,
    href: "https://www.instagram.com/entre.hojas",
  },
  {
    label: "Correo electrónico",
    value: "EntreHojas@gmail.com",
    icon: Mail,
    href: "mailto:EntreHojas@gmail.com",
  },
];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary";

type PhotoButtonProps = {
  index: number;
  onOpen: (index: number) => void;
  className?: string;
};

/** Foto del vivero que se abre en pantalla completa. */
function PhotoButton({ index, onOpen, className = "" }: PhotoButtonProps) {
  return (
    <button
      type="button"
      onClick={() => onOpen(index)}
      aria-label={`Ver foto ${index + 1} del vivero en pantalla completa`}
      className={`cursor-zoom-in overflow-hidden ${focusRing} ${className}`}>
      <img src={photos[index]} alt="" className="size-full object-cover" />
    </button>
  );
}

export default function About() {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <div className="flex flex-col gap-12 pb-28 text-black lg:gap-20 lg:pb-16">
      <section className="mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-12 lg:px-8 lg:pt-8">
        <div className="relative h-88 sm:h-120 lg:order-2 lg:grid lg:h-128 lg:grid-cols-[3fr_2fr] lg:grid-rows-2 lg:gap-4">
          <PhotoButton
            index={0}
            onOpen={setViewerIndex}
            className="block size-full lg:row-span-2 lg:rounded-2xl"
          />
          {[1, 2].map((index) => (
            <PhotoButton
              key={index}
              index={index}
              onOpen={setViewerIndex}
              className="hidden rounded-2xl lg:block"
            />
          ))}
          <Link
            to="/"
            aria-label="Ir al inicio"
            className={`absolute left-4 top-4 flex size-12 items-center justify-center rounded-full bg-bg-light shadow-md lg:hidden ${focusRing}`}>
            <img src={Logo} alt="" className="size-8 object-contain" />
          </Link>
        </div>

        {/* En el celu el texto sube sobre la foto como una hoja. */}
        <div className="relative -mt-8 flex flex-col gap-4 rounded-t-3xl bg-bg-light px-6 pt-8 sm:px-10 lg:mt-0 lg:gap-6 lg:bg-transparent lg:p-0">
          <h1 className="text-balance font-Outfit text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
            Cultivamos cada planta con nuestras propias manos
          </h1>
          <p className="font-Manrope text-base leading-relaxed text-black/80 lg:text-lg">
            Le dedicamos tiempo y cuidado a cada una para que llegue a tu hogar
            en las mejores condiciones.
          </p>
          <div className="mt-2 flex gap-3">
            <a
              href={WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`flex h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-dark px-4 font-Outfit text-base text-white transition hover:bg-primary-darkest lg:flex-none lg:px-6 ${focusRing}`}>
              <img src={Whatsapp} alt="" className="size-6 translate-y-0.5" />
              Escribinos
            </a>
            <Link
              to="/categories"
              className={`flex h-12 flex-1 items-center justify-center rounded-lg border border-primary-dark px-4 font-Outfit text-base text-primary-darkest transition hover:bg-primary/25 lg:flex-none lg:px-6 ${focusRing}`}>
              Ver plantas
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-label="Más fotos del vivero"
        className="flex snap-x scroll-px-6 gap-3 overflow-x-auto px-6 scrollbar-none sm:scroll-px-10 sm:px-10 lg:hidden">
        {[1, 2, 3].map((index) => (
          <PhotoButton
            key={index}
            index={index}
            onOpen={setViewerIndex}
            className={`h-52 shrink-0 snap-start rounded-2xl ${index === 1 ? "w-40" : "w-68"}`}
          />
        ))}
      </section>

      <section className="bg-primary/30 py-10 lg:py-14">
        <div className="mx-auto w-full max-w-6xl px-6 sm:px-10 lg:px-8">
          <h2 className="mb-6 font-Outfit text-2xl font-medium lg:mb-8 lg:text-3xl">
            Cómo comprás
          </h2>
          <ul className="grid gap-6 md:grid-cols-3 lg:gap-10">
            {steps.map(({ icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-bg-light text-primary-dark">
                  {icon}
                </span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-Outfit text-lg font-medium">{title}</h3>
                  <p className="font-Manrope text-base text-black/75">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-6 sm:px-10 lg:px-8">
        <h2 className="mb-2 font-Outfit text-2xl font-medium lg:mb-6 lg:text-3xl">
          Contacto
        </h2>
        <ul className="divide-y divide-black/15 font-Manrope text-base lg:grid lg:grid-cols-3 lg:divide-y-0 lg:gap-6">
          {contacts.map(({ label, value, icon, href }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label}: ${value}`}
                className={`flex min-h-14 items-center gap-3 transition hover:text-primary-dark lg:min-h-16 lg:rounded-2xl lg:border lg:border-primary-dark/25 lg:px-6 lg:hover:bg-primary/20 ${focusRing}`}>
                <img
                  src={icon}
                  alt=""
                  className="size-6 shrink-0 translate-y-0.5 object-contain"
                />
                <span className="min-w-0 flex-1 wrap-anywhere">{value}</span>
                <Arrow className="size-4 shrink-0 rotate-180 text-black/50" />
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* En escritorio la firma ya está en el pie de la tienda. */}
      <p className="text-center font-Manrope text-sm text-black/60 lg:hidden">
        <DevCredit prefix="Sitio desarrollado por" />
      </p>

      <ImageViewer
        index={viewerIndex}
        onClose={() => setViewerIndex(null)}
        images={photos.map((src, index) => ({
          src,
          alt: `Vivero de Entre Hojas, foto ${index + 1}`,
        }))}
      />
    </div>
  );
}
