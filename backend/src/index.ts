import dotenv from "dotenv";
import { app } from "@/app.js";
import { getCardRefSecret, getJwtSecret } from "@/lib/auth-config.js";
import { startDemoReset } from "@/modules/demo/demo-reset.js";
import {
  InvalidAdminConfigError,
  userService,
} from "@/modules/users/user.service.js";

dotenv.config();
const port = process.env.PORT;
// Fail now rather than on the first login.
getJwtSecret();
getCardRefSecret();

try {
  await userService.ensureInitialAdmin(process.env);
} catch (error) {
  if (error instanceof InvalidAdminConfigError) throw error;
  // An unreachable database must not keep the server from booting.
  console.error("Could not check for an initial admin:", error);
}

// Before listening, so nobody sees a half-filled demo shop.
await startDemoReset();

app.listen(port, () => {
  console.log(`server started at http://localhost:${port}`);
});
