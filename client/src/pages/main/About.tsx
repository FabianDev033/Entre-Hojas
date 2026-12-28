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
import { DevCredit, ImageViewer } from "../../Components/common";
import { businessDetails } from "../../utils/storeBusiness";
import { STORE_WHATSAPP_DISPLAY, whatsappLink } from "../../utils/storeContact";

/** La primera es la que se ve en la página; el resto se recorre en el visor. */
const photos = [Plants2, Plants1, Plants3, Plants4];

const facts = [
  { title: "Envío gratis", text: "En Villa Mercedes y San Luis capital." },
  { title: "Coordinamos por WhatsApp", text: "Te escribimos para acordar día y horario." },
  { title: "Pagás al recibir", text: "En efectivo, por transferencia o con Mercado Pago." },
];

const contacts = [
  {
    label: "WhatsApp",
    value: STORE_WHATSAPP_DISPLAY,
    icon: Whatsapp,
    href: whatsappLink("¡Hola! Tengo una consulta sobre las plantas."),
  },
  {
    label: "Instagram",
    value: "entre.hojas02",
    icon: Instagram,
    href: "https://www.instagram.com/entre.hojas02",
  },
  {
    label: "Correo electrónico",
    value: "entrehojas.vm@gmail.com",
    icon: Mail,
    href: "mailto:entrehojas.vm@gmail.com",
  },
];

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary";

export default function About() {
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 px-6 pb-28 pt-6 text-black sm:px-10 lg:gap-16 lg:px-8 lg:pb-20 lg:pt-12">
      <section className="flex flex-col gap-8 lg:gap-12">
        <Link
          to="/"
          aria-label="Ir al inicio"
          className={`self-start rounded-full lg:hidden ${focusRing}`}>
          <img src={Logo} alt="" className="size-12 object-contain" />
        </Link>

        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-3 lg:items-end lg:gap-10">
          <h1 className="text-balance font-Outfit text-4xl font-semibold leading-tight lg:col-span-2 lg:text-6xl lg:leading-tight">
            Cultivamos cada planta con nuestras propias manos
          </h1>
          <div className="flex flex-col items-start gap-6">
            <p className="font-Manrope text-base leading-relaxed text-black/80">
              Le dedicamos tiempo y cuidado a cada una para que llegue a tu
              hogar en las mejores condiciones.
            </p>
            <Link
              to="/categories"
              className={`flex h-12 items-center rounded-lg bg-primary-dark px-8 font-Outfit text-base text-white transition hover:bg-primary-darkest ${focusRing}`}>
              Ver plantas
            </Link>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setViewerIndex(0)}
          aria-label="Ver las fotos del vivero en pantalla completa"
          className={`relative h-96 w-full cursor-zoom-in overflow-hidden rounded-2xl lg:h-128 ${focusRing}`}>
          <img src={photos[0]} alt="" className="size-full object-cover" />
          <span className="absolute bottom-4 right-4 rounded-lg bg-bg-light px-4 py-2 font-Outfit text-base">
            Ver {photos.length} fotos
          </span>
        </button>
      </section>

      <ul className="grid gap-6 md:grid-cols-3 md:gap-10">
        {facts.map(({ title, text }) => (
          <li key={title} className="flex flex-col gap-1">
            <h2 className="font-Outfit text-xl font-medium">{title}</h2>
            <p className="font-Manrope text-base text-black/75">{text}</p>
          </li>
        ))}
      </ul>

      <section className="border-t border-black/15 pt-10 lg:pt-12">
        <h2 className="mb-4 font-Outfit text-2xl font-semibold lg:mb-6 lg:text-3xl">
          Contacto
        </h2>
        <ul className="grid font-Manrope text-base md:grid-cols-3 md:gap-10">
          {contacts.map(({ label, value, icon, href }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label}: ${value}`}
                className={`inline-flex min-h-12 items-center gap-3 underline-offset-4 hover:underline ${focusRing}`}>
                <img src={icon} alt="" className="size-6 shrink-0 translate-y-0.5 object-contain" />
                {value}
              </a>
            </li>
          ))}
        </ul>
      </section>

      {businessDetails.length > 0 && (
        <section className="border-t border-black/15 pt-10 lg:pt-12">
          <h2 className="mb-6 font-Outfit text-2xl font-semibold lg:mb-8 lg:text-3xl">
            Datos del negocio
          </h2>
          <dl className="grid gap-6 font-Manrope text-base md:grid-cols-3 md:gap-x-10">
            {businessDetails.map(({ label, value, href }) => (
              <div key={label} className="flex flex-col gap-1">
                <dt className="text-black/70">{label}</dt>
                <dd className="wrap-anywhere">
                  {href ? (
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`underline decoration-black/30 underline-offset-4 hover:decoration-current ${focusRing}`}>
                      {value}
                    </a>
                  ) : (
                    value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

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
