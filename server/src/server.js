import "dotenv/config";
import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";

async function bootstrap() {
  await connectDB();
  app.listen(PORT, HOST, () => {
    console.log(`[server] SMIT Edu listening on http://${HOST}:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error("[server] Startup failed:", err.message);
  process.exit(1);
});
