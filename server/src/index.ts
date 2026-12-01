import { config } from "./config.js";
import { createApp } from "./app.js";
import { runSubscriptionMaintenance } from "./modules/payments/service.js";
import { smsStatus } from "./modules/auth/sms.js";
import { aiStatus } from "./lib/ai.js";

const app = createApp();
app.listen(config.PORT, async () => {
  console.log(`PROGRAMMING ACADEMY 2.4 API on :${config.PORT} (${config.NODE_ENV})`);
  console.log("SMS:", smsStatus(), "AI:", await aiStatus().catch(() => "unknown"));
});

const tick = () => runSubscriptionMaintenance().catch((e) => console.error("maintenance failed", e));
setTimeout(tick, 5_000);
setInterval(tick, 60 * 60_000);
