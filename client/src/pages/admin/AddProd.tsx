import ProductForm from "../../Components/admin/ProductForm";

export default function AddProd() {
  return (
    <main className="min-h-svh bg-bg-dark px-4 pb-32 pt-4 font-Manrope text-black sm:px-6 lg:h-svh lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-contain lg:px-6 lg:py-5">
      <div className="mx-auto w-full max-w-2xl lg:mx-0 lg:max-w-[86.4rem]">
        <ProductForm />
      </div>
    </main>
  );
}
