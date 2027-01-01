import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = Number(process.env.PORT || 5000);

async function bootstrap() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`[server] SMIT Edu API listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error("[server] Startup failed:", err.message);
  process.exit(1);
});
