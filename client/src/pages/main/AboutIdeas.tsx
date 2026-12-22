import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Whatsapp, Instagram, Mail, Plants1, Plants2, Plants3, Plants4, Logo } from "../../assets/images";
import { Arrow, Lock, Phone, CameBack, Truck, Wallet } from "../../assets/icons";
import { DevCredit, ImageViewer } from "../../Components/common";
import { whatsappLink } from "../../utils/storeContact";

const photos = [Plants2, Plants4, Plants1, Plants3];
const WHATSAPP = whatsappLink("Hola! Tengo una consulta sobre una planta.");
const contacts = [
  { label: "WhatsApp", value: "2657 20-2434", icon: Whatsapp, href: WHATSAPP },
  { label: "Instagram", value: "Entre.Hojas", icon: Instagram, href: "https://www.instagram.com/entre.hojas" },
  { label: "Correo", value: "EntreHojas@gmail.com", icon: Mail, href: "mailto:EntreHojas@gmail.com" },
];
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary";

/** Dato que todavía falta pedirle a Pedro. */
const Pending = ({ children = "A completar" }: { children?: ReactNode }) => (
  <span className="rounded-md border border-dashed border-warn px-2 py-1 text-sm text-black/70">{children}</span>
);

const businessData = ["Titular", "CUIT", "Domicilio"];

function Photo({ index, open, className = "" }: { index: number; open: (i: number) => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={() => open(index)}
      aria-label={`Ver foto ${index + 1} en pantalla completa`}
      className={`block cursor-zoom-in overflow-hidden ${focus} ${className}`}>
      <img src={photos[index]} alt="" className="size-full object-cover" />
    </button>
  );
}

function Viewer({ index, setIndex }: { index: number | null; setIndex: (i: number | null) => void }) {
  return (
    <ImageViewer
      index={index}
      onClose={() => setIndex(null)}
      images={photos.map((src, i) => ({ src, alt: `El vivero de Entre Hojas, foto ${i + 1}` }))}
    />
  );
}

const WhatsappButton = ({ className = "" }: { className?: string }) => (
  <a
    href={WHATSAPP}
    target="_blank"
    rel="noopener noreferrer"
    className={`flex h-12 items-center justify-center gap-2 rounded-lg bg-primary-dark px-6 font-Outfit text-base text-white transition hover:bg-primary-darkest ${focus} ${className}`}>
    <img src={Whatsapp} alt="" className="size-6 translate-y-0.5" />
    Escribinos
  </a>
);

const Credit = () => (
  <p className="text-center font-Manrope text-sm text-black/60 lg:hidden">
    <DevCredit prefix="Sitio desarrollado por" />
  </p>
);

const LEGAL = ["Cambios y devoluciones", "Privacidad", "Botón de arrepentimiento"];

/** Idea A: primero el vivero (fotos grandes), después cómo se compra, y los datos al cierre. */
export function AboutA() {
  const [viewer, setViewer] = useState<number | null>(null);
  const steps = [
    { icon: <Truck className="size-7" />, title: "Envío gratis", text: "En Villa Mercedes y San Luis capital." },
    { icon: <Phone className="size-5" />, title: "Coordinamos por WhatsApp", text: "Te escribimos para acordar día y horario." },
    { icon: <Wallet className="size-6" />, title: "Pagás al recibir", text: "En efectivo o por transferencia." },
  ];
  return (
    <div className="flex flex-col gap-12 pb-28 text-black lg:gap-20 lg:pb-20">
      <section className="mx-auto w-full max-w-6xl lg:grid lg:grid-cols-[5fr_7fr] lg:items-center lg:gap-12 lg:px-8 lg:pt-8">
        <div className="relative h-88 sm:h-120 lg:order-2 lg:grid lg:h-128 lg:grid-cols-[3fr_2fr] lg:grid-rows-2 lg:gap-4">
          <Photo index={0} open={setViewer} className="size-full lg:row-span-2 lg:rounded-2xl" />
          <Photo index={1} open={setViewer} className="hidden rounded-2xl lg:block" />
          <Photo index={2} open={setViewer} className="hidden rounded-2xl lg:block" />
          <Link to="/" aria-label="Ir al inicio" className={`absolute left-4 top-4 flex size-12 items-center justify-center rounded-full bg-bg-light shadow-md lg:hidden ${focus}`}>
            <img src={Logo} alt="" className="size-8 object-contain" />
          </Link>
        </div>
        <div className="relative -mt-8 flex flex-col gap-4 rounded-t-3xl bg-bg-light px-6 pt-8 sm:px-10 lg:mt-0 lg:gap-6 lg:bg-transparent lg:p-0">
          <h1 className="text-balance font-Outfit text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
            Cultivamos cada planta con nuestras propias manos
          </h1>
          <p className="font-Manrope text-base leading-relaxed text-black/80 lg:text-lg">
            Le dedicamos tiempo y cuidado a cada una para que llegue a tu hogar en las mejores condiciones.
          </p>
          <div className="mt-2 flex gap-3">
            <WhatsappButton className="flex-1 lg:flex-none" />
            <Link to="/categories" className={`flex h-12 flex-1 items-center justify-center rounded-lg border border-primary-dark px-6 font-Outfit text-base text-primary-darkest transition hover:bg-primary/25 lg:flex-none ${focus}`}>
              Ver plantas
            </Link>
          </div>
        </div>
      </section>

      <div className="flex snap-x gap-3 overflow-x-auto scrollbar-none px-6 sm:px-10 lg:hidden">
        {[1, 2, 3].map((i) => (
          <Photo key={i} index={i} open={setViewer} className={`h-52 shrink-0 snap-center rounded-2xl ${i === 1 ? "w-40" : "w-68"}`} />
        ))}
      </div>

      <section className="bg-primary/30 py-10 lg:py-14">
        <div className="mx-auto w-full max-w-6xl px-6 sm:px-10 lg:px-8">
          <h2 className="mb-6 font-Outfit text-2xl font-medium lg:mb-8 lg:text-3xl">Cómo comprás</h2>
          <ul className="grid gap-6 md:grid-cols-3 lg:gap-10">
            {steps.map(({ icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-bg-light text-primary-dark">{icon}</span>
                <div className="flex flex-col gap-1">
                  <h3 className="font-Outfit text-lg font-medium">{title}</h3>
                  <p className="font-Manrope text-base text-black/75">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto grid w-full max-w-6xl gap-10 px-6 sm:px-10 md:grid-cols-2 lg:gap-16 lg:px-8">
        <div>
          <h2 className="mb-2 font-Outfit text-2xl font-medium lg:text-3xl">Contacto</h2>
          <ContactList />
        </div>
        <div>
          <h2 className="mb-2 font-Outfit text-2xl font-medium lg:text-3xl">Datos del negocio</h2>
          <BusinessData />
        </div>
        <nav aria-label="Información legal" className="flex flex-col gap-x-8 border-t border-black/15 pt-4 font-Manrope text-base md:col-span-2 md:flex-row">
          {LEGAL.map((label) => (
            <a key={label} href="#" className={`flex min-h-12 items-center justify-between text-primary-darkest underline decoration-primary-dark/40 underline-offset-4 hover:decoration-current ${focus}`}>
              {label}
            </a>
          ))}
        </nav>
      </section>
      <Credit />
      <Viewer index={viewer} setIndex={setViewer} />
    </div>
  );
}

function ContactList() {
  return (
    <ul className="font-Manrope text-base">
      {contacts.map(({ label, value, icon, href }) => (
        <li key={label} className="border-b border-black/15 last:border-0">
          <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label}: ${value}`} className={`flex min-h-14 items-center gap-3 hover:text-primary-dark ${focus}`}>
            <img src={icon} alt="" className="size-6 shrink-0 translate-y-0.5 object-contain" />
            <span className="min-w-0 flex-1 break-words">{value}</span>
            <Arrow className="size-4 shrink-0 rotate-180 text-black/50" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function BusinessData() {
  return (
    <dl className="font-Manrope text-base">
      {businessData.map((label) => (
        <div key={label} className="flex min-h-14 items-center justify-between gap-4 border-b border-black/15 last:border-0">
          <dt className="text-black/70">{label}</dt>
          <dd><Pending /></dd>
        </div>
      ))}
    </dl>
  );
}

/** Idea B: centro de ayuda. Todo (envíos, pagos, devoluciones, datos) se responde en esta misma página. */
export function AboutB() {
  const [viewer, setViewer] = useState<number | null>(null);
  const topics: { title: string; icon: ReactNode; body: ReactNode; open?: boolean }[] = [
    {
      title: "Envíos",
      icon: <Truck className="size-6" />,
      open: true,
      body: (
        <>
          <p>El envío es gratis en toda la zona de entrega.</p>
          <p><b className="font-semibold">Villa Mercedes:</b> a la mayor brevedad posible, según disponibilidad.</p>
          <p><b className="font-semibold">San Luis capital:</b> el fin de semana, con aviso previo del horario.</p>
        </>
      ),
    },
    { title: "Pagos", icon: <Wallet className="size-5" />, body: <p>Pagás al recibir, en efectivo o por transferencia bancaria.</p> },
    { title: "Cambios y devoluciones", icon: <CameBack className="size-5" />, body: <Pending>Texto a definir con Pedro</Pending> },
    { title: "Tus datos personales", icon: <Lock className="size-5" />, body: <Pending>Texto a definir</Pending> },
  ];
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 pb-28 pt-4 text-black sm:px-8 lg:gap-12 lg:pb-20 lg:pt-6">
      <section className="overflow-hidden rounded-3xl bg-primary-darkest text-white md:grid md:grid-cols-2">
        <div className="flex flex-col justify-center gap-4 p-6 sm:p-8 lg:p-12">
          <h1 className="font-Outfit text-3xl font-semibold lg:text-5xl">Entre Hojas</h1>
          <p className="font-Manrope text-base leading-relaxed text-white/90 lg:text-lg">
            Cultivamos nuestras plantas con nuestras propias manos, con tiempo y cuidado para que lleguen a tu hogar en las mejores condiciones.
          </p>
        </div>
        <div className="grid h-52 grid-cols-3 gap-1 md:h-88">
          <Photo index={0} open={setViewer} className="col-span-2 size-full" />
          <Photo index={1} open={setViewer} className="size-full" />
        </div>
      </section>

      <div className="grid gap-8 lg:grid-cols-[7fr_5fr] lg:items-start lg:gap-12">
        <section className="order-2 lg:order-1">
          <h2 className="mb-4 font-Outfit text-2xl font-medium lg:text-3xl">Antes de comprar</h2>
          <div className="flex flex-col gap-3">
            {topics.map(({ title, icon, body, open }) => (
              <details key={title} open={open} className="group rounded-2xl bg-bg-dark px-4 lg:px-6">
                <summary className={`flex min-h-16 cursor-pointer list-none items-center gap-4 font-Outfit text-lg [&::-webkit-details-marker]:hidden ${focus}`}>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/40 text-primary-darkest">{icon}</span>
                  <span className="flex-1">{title}</span>
                  <Arrow className="size-4 -rotate-90 text-black/60 transition group-open:rotate-90" />
                </summary>
                <div className="flex flex-col gap-2 pb-6 pl-14 font-Manrope text-base leading-relaxed text-black/80">{body}</div>
              </details>
            ))}
          </div>
          <a href="#" className={`mt-4 flex h-12 items-center justify-center rounded-lg border border-primary-dark px-6 font-Outfit text-base text-primary-darkest hover:bg-primary/25 lg:inline-flex ${focus}`}>
            Botón de arrepentimiento
          </a>
        </section>

        <aside className="order-1 rounded-2xl border border-primary-dark/25 bg-bg-light p-5 lg:order-2 lg:p-8">
          <h2 className="mb-2 font-Outfit text-2xl font-medium">Contacto</h2>
          <ContactList />
          <WhatsappButton className="mt-3" />
          <h2 className="mb-2 mt-8 font-Outfit text-2xl font-medium">Datos del negocio</h2>
          <BusinessData />
        </aside>
      </div>
      <Credit />
      <Viewer index={viewer} setIndex={setViewer} />
    </div>
  );
}
