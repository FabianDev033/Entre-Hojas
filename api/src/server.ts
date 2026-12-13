import { createApp } from "./app.js";
import { container } from "./main/container.js";

const PORT = Number(process.env.PORT ?? 3000);

createApp(container).listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
