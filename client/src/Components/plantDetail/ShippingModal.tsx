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

/** Envío y forma de pago: lista con íconos, todo a la vista. */
export default function ShippingModal({ onClose }: { onClose: () => void }) {
  return (
    <DetailSheet
      title="Envío y forma de pago"
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="h-12 w-full cursor-pointer rounded-full bg-primary-dark/15 font-Outfit text-lg text-primary-dark">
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
          En efectivo, por transferencia o con Mercado Pago, cuando te la llevamos a tu casa.
        </InfoRow>
        <InfoRow icon={<Phone className="size-4" />} title="Coordinamos por WhatsApp">
          Después de tu pedido te escribimos para confirmar la compra y acordar día y horario.
        </InfoRow>
      </ul>
    </DetailSheet>
  );
}
