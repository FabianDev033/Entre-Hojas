import type { ReactNode } from "react";
import { Location, Phone, Truck, Wallet } from "../../assets/icons";
import DetailSheet from "./DetailSheet";

function InfoRow({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/25 text-primary-dark">
        {icon}
      </span>
      <div className="flex flex-col gap-1 pt-1">
        <span className="font-Outfit text-base text-black">{title}</span>
        <div className="font-Manrope text-sm font-light text-black/70">{children}</div>
      </div>
    </li>
  );
}

/** Idea A: lista con íconos, todo a la vista en una tarjeta. */
export function ShippingModalList({ onClose }: { onClose: () => void }) {
  return (
    <DetailSheet
      title="Envío y forma de pago"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full cursor-pointer rounded-lg bg-primary-dark/15 font-Outfit text-lg text-primary-dark">
          Entendido
        </button>
      }>
      <ul className="flex flex-col gap-5">
        <InfoRow icon={<Truck className="size-6" />} title="Envío gratis">
          Sin costo extra, en toda la zona de entrega.
        </InfoRow>
        <InfoRow icon={<Location className="h-5 w-4 [&_path]:fill-current" />} title="Zonas y tiempos">
          <ul className="mt-1 flex flex-col gap-2">
            <li>
              <span className="font-medium text-black">Villa Mercedes:</span> entregamos a la mayor brevedad posible,
              según disponibilidad.
            </li>
            <li>
              <span className="font-medium text-black">San Luis capital:</span> entregamos el fin de semana y te avisamos
              el horario con anticipación.
            </li>
          </ul>
        </InfoRow>
        <InfoRow icon={<Wallet className="size-5" />} title="Pagás al recibir">
          En efectivo o por transferencia bancaria, al momento de la entrega.
        </InfoRow>
        <InfoRow icon={<Phone className="size-4" />} title="Coordinamos por WhatsApp">
          Después de tu pedido te escribimos para confirmar la compra y acordar día y horario.
        </InfoRow>
      </ul>
    </DetailSheet>
  );
}

const steps = [
  { title: "Hacés tu pedido", text: "Desde la tienda, sin pagar nada todavía." },
  { title: "Te escribimos por WhatsApp", text: "Confirmamos la compra y acordamos día y horario." },
  { title: "Te lo llevamos gratis", text: "El envío no tiene costo." },
  { title: "Pagás al recibir", text: "En efectivo o por transferencia bancaria." },
];

/** Idea B: el recorrido de la compra en pasos + las dos ciudades en tarjetas. */
export function ShippingModalSteps({ onClose }: { onClose: () => void }) {
  return (
    <DetailSheet title="¿Cómo es la entrega?" subtitle="Envío gratis · pagás al recibir" onClose={onClose} desktop="side">
      <div className="flex flex-col gap-6">
        <ol className="flex flex-col">
          {steps.map((step, index) => (
            <li key={step.title} className="relative flex gap-4 pb-5 last:pb-0">
              {index < steps.length - 1 && (
                <span className="absolute top-8 bottom-0 left-4 w-px bg-primary-dark/25" aria-hidden="true" />
              )}
              <span className="z-10 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-dark font-Outfit text-sm text-bg-light">
                {index + 1}
              </span>
              <div className="flex flex-col gap-1 pt-1">
                <span className="font-Outfit text-base text-black">{step.title}</span>
                <span className="font-Manrope text-sm font-light text-black/70">{step.text}</span>
              </div>
            </li>
          ))}
        </ol>
        <div className="flex flex-col gap-2">
          <span className="font-Manrope text-xs font-semibold tracking-wide text-black/50 uppercase">Dónde entregamos</span>
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1 rounded-xl bg-bg-dark p-4">
              <span className="font-Outfit text-base text-black">Villa Mercedes</span>
              <span className="font-Manrope text-xs font-light text-black/70">
                Lo antes posible, según disponibilidad.
              </span>
            </div>
            <div className="flex flex-col gap-1 rounded-xl bg-bg-dark p-4">
              <span className="font-Outfit text-base text-black">San Luis capital</span>
              <span className="font-Manrope text-xs font-light text-black/70">
                Fines de semana, con horario avisado antes.
              </span>
            </div>
          </div>
        </div>
      </div>
    </DetailSheet>
  );
}

export default ShippingModalList;
