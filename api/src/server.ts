import app from "./app.js";
import { container } from "./main/container.js";

const PORT = Number(process.env.PORT ?? 3000);

container.monthlyStatistics.start();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
