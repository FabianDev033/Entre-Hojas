# Documentación de Entre Hojas

[Volver al README principal](../README.md)

| Necesito… | Leer |
| --- | --- |
| Instalar el proyecto, correr tests o probar desde el celu | [Desarrollo local](desarrollo.md) |
| Entender cómo está organizada la API o sumar un caso de uso | [Arquitectura](arquitectura.md) |
| Saber qué pasa con el stock, las órdenes, las ofertas o las estadísticas | [Reglas de negocio](reglas-de-negocio.md) |
| Publicar una versión o tocar la configuración de producción | [Despliegue](despliegue.md) |
| Ver todas las pantallas o renovar las imágenes | [Capturas](capturas.md) |
| Cargar muchas plantas de una vez | [Importar plantas desde un CSV](../api/import/README.md) |

## Cómo mantener la documentación

- Cada PR que cambia una regla, una variable de entorno o un comando actualiza la guía que corresponda en el mismo PR.
- Si el cambio se ve en pantalla, se renuevan las capturas que lo muestran (ver [Capturas](capturas.md)).
- El README principal presenta el producto; el detalle va en estas guías.
- Todo ejemplo usa datos inventados. Nunca se commitean `.env`, dumps de la base ni datos de clientes.
