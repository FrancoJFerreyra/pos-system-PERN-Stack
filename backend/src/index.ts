import dotenv from "dotenv";
import { app } from "@/app.js";
import {
  InvalidAdminConfigError,
  userService,
} from "@/modules/users/user.service.js";

dotenv.config();
const port = process.env.PORT;

try {
  await userService.ensureInitialAdmin(process.env);
} catch (error) {
  if (error instanceof InvalidAdminConfigError) throw error;
  // An unreachable database must not keep the server from booting.
  console.error("Could not check for an initial admin:", error);
}

app.listen(port, () => {
  console.log(`server started at http://localhost:${port}`);
});
