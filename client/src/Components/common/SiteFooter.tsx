import DevCredit from "./DevCredit";

/**
 * Pie de la tienda en escritorio (no va en carrito ni checkout). En celu la barra flotante ocupa el borde de abajo,
 * así que ahí la firma va al cierre de Nosotros.
 */
export default function SiteFooter() {
  return (
    <footer className="relative z-10 hidden lg:block">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 border-t border-black/10 px-8 py-6 font-Manrope text-sm text-black/50">
        <span>© {new Date().getFullYear()} Entre Hojas</span>
        <DevCredit />
      </div>
    </footer>
  );
}
