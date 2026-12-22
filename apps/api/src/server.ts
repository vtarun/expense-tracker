import { app } from "./app.js";
import { sweepScratch } from "./services/media.js";
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw new Error("Invalid PORT");
await sweepScratch();
app.listen(port, "0.0.0.0", () => console.log(`API listening on port ${port}`));
