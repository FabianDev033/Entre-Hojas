import { useState } from "react";
import { descriptionBlocks } from "../../utils/descriptionBlocks";

/** Más largo que esto, en celu y tablet se muestra el comienzo y "Leer más". */
const LONG_TEXT = 500;

export default function PlantDescription({ text }: { text: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const isFolded = text.length > LONG_TEXT && !isOpen;

  return (
    <section aria-labelledby="plant-description" className="flex flex-col gap-3 border-t border-black/10 pt-6">
      <h2 id="plant-description" className="font-Outfit text-xl font-medium text-black">
        Sobre la planta
      </h2>
      <div
        id="plant-description-text"
        className={`flex flex-col gap-3 font-Manrope text-base leading-7 wrap-break-word text-black ${
          isFolded ? "max-lg:max-h-56 max-lg:overflow-hidden max-lg:mask-b-from-60%" : ""
        }`}>
        {descriptionBlocks(text).map((block, index) =>
          block.type === "list" ? (
            <ul key={index} className="flex list-disc flex-col gap-2 pl-5 marker:text-primary-dark">
              {block.items.map((item, itemIndex) => (
                <li key={itemIndex}>{item}</li>
              ))}
            </ul>
          ) : block.type === "title" ? (
            <h3 key={index} className="pt-1 font-semibold">
              {block.text}
            </h3>
          ) : (
            <p key={index}>{block.text}</p>
          ),
        )}
      </div>
      {text.length > LONG_TEXT && (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="plant-description-text"
          onClick={() => setIsOpen((current) => !current)}
          className="-my-2 flex min-h-11 w-fit cursor-pointer items-center font-Manrope text-base font-semibold text-primary-darkest underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-primary-darkest lg:hidden">
          {isOpen ? "Leer menos" : "Leer más"}
        </button>
      )}
    </section>
  );
}
