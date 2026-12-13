// La app real con el container real (MySQL). Se carga de forma diferida porque
// importar el container exige las variables de entorno de la base.
export async function loadApp() {
  const { container } = await import("../../src/main/container.js");
  const { createApp } = await import("../../src/app.js");
  return createApp(container);
}
