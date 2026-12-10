import app from "./app.js";
import monthlyStatisticsService from "./services/monthly-statistics.service.js";

const PORT = Number(process.env.PORT ?? 3000);

monthlyStatisticsService.start();

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
