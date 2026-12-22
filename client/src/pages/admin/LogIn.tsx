import { useState, type FormEvent } from "react";
import axios from "axios";
import { User, Lock } from "../../assets/icons";
import { Logo } from "../../assets/images";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useAdminPwa } from "../../hooks/useAdminPwa";
import { useApplyAdminTheme } from "../../hooks/useAdminTheme";
import { Notice } from "../../Components/common";

const inputClass =
  "h-12 w-full rounded-xl border border-plum/40 bg-bg-light pl-12 pr-4 font-Manrope text-base text-black shadow-sm placeholder:text-black/50 focus:border-plum focus:outline-none focus:ring-2 focus:ring-plum/20";

export default function LogIn() {
  useAdminPwa();
  const navigate = useNavigate();
  const { login } = useAuth();
  useApplyAdminTheme();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const credentials = {
      user: String(formData.get("user") ?? "").trim(),
      password: String(formData.get("password") ?? ""),
    };

    if (!credentials.user || !credentials.password) {
      setErrorMessage("Completá el usuario y la contraseña.");
      return;
    }

    try {
      setErrorMessage(null);
      setIsSubmitting(true);
      await login(credentials);
      navigate("/admin", { replace: true });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        setErrorMessage("Usuario o contraseña incorrectos.");
      } else if (axios.isAxiosError(error) && error.response?.status === 400) {
        setErrorMessage("Completá el usuario y la contraseña.");
      } else if (axios.isAxiosError(error) && error.response?.status === 429) {
        setErrorMessage("Demasiados intentos. Esperá unos minutos y volvé a probar.");
      } else {
        setErrorMessage("No pudimos iniciar sesión. Probá de nuevo.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-8 bg-bg-dark px-4 py-12">
      <header className="flex flex-col items-center gap-2 text-center">
        <img src={Logo} alt="" className="h-20 w-20" />
        <h1 className="font-Outfit text-3xl font-semibold text-black">
          Entre Hojas
        </h1>
        <p className="font-Manrope text-base text-black/60">
          Panel de administración
        </p>
      </header>

      <section className="w-full max-w-sm rounded-3xl bg-bg-light p-6 shadow-md sm:p-8">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex flex-col gap-4">
          <h2 className="font-Outfit text-2xl font-medium text-black">
            Iniciar sesión
          </h2>

          <label className="relative flex items-center">
            <span className="sr-only">Usuario</span>
            <User
              aria-hidden="true"
              className="pointer-events-none absolute left-4 h-5 w-5 text-plum"
            />
            <input
              name="user"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              placeholder="Usuario"
              className={inputClass}
            />
          </label>

          <label className="relative flex items-center">
            <span className="sr-only">Contraseña</span>
            <Lock
              aria-hidden="true"
              className="pointer-events-none absolute left-4 h-5 w-5 text-plum"
            />
            <input
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Contraseña"
              className={`${inputClass} pr-20`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-pressed={showPassword}
              className="absolute right-2 h-8 cursor-pointer rounded-lg px-2 font-Manrope text-sm text-plum hover:bg-mauve/40 focus-visible:outline-2 focus-visible:outline-plum">
              {showPassword ? "Ocultar" : "Mostrar"}
            </button>
          </label>

          {errorMessage && (
            <Notice>{errorMessage}</Notice>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="mt-2 h-12 w-full cursor-pointer rounded-xl bg-plum font-Outfit text-lg text-bg-light shadow-md transition hover:bg-plum-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-plum disabled:cursor-wait disabled:opacity-70">
            {isSubmitting ? "Ingresando..." : "Ingresar"}
          </button>
        </form>
      </section>
    </main>
  );
}
