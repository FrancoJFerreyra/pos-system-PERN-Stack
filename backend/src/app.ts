import express from "express";
import cors from "cors";
import { getAllowedOrigins } from "@/lib/auth-config.js";
import { getTrustProxyHops } from "@/lib/trust-proxy.js";
import { serveWebApp } from "@/lib/web-app.js";
import errorHandler from "@/middlewares/error-handler.js";
import authRouter from "@/modules/auth/auth.routes.js";
import userRouter from "@/modules/users/user.routes.js";
import permissionRouter from "@/modules/permissions/permission.routes.js";
import productRouter from "@/modules/products/product.routes.js";
import categoryRouter from "@/modules/categories/category.routes.js";
import orderRouter from "@/modules/orders/order.routes.js";
import reportRouter from "@/modules/orders/report.routes.js";
import cashSessionRouter from "@/modules/cash-sessions/cash-session.routes.js";
import cardPaymentRouter from "@/modules/card-payments/card-payment.routes.js";
import demoRouter from "@/modules/demo/demo.routes.js";

const app = express();

// Behind a proxy, `req.ip` (the login rate limit) comes from X-Forwarded-For.
app.set("trust proxy", getTrustProxyHops());

app.use(
  cors({
    // The refresh cookie travels with `credentials`, which a wildcard origin
    // cannot carry. Read per request so the list follows the environment.
    origin: (origin, callback) =>
      callback(
        null,
        origin !== undefined && getAllowedOrigins().includes(origin),
      ),
    credentials: true,
  }),
);
app.use(express.json());

//routes
app.use("/api/auth", authRouter);
app.use("/api/users", userRouter);
app.use("/api/permissions", permissionRouter);
app.use("/api/products", productRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/orders", orderRouter);
app.use("/api/reports", reportRouter);
app.use("/api/cash-sessions", cashSessionRouter);
app.use("/api/card-payments", cardPaymentRouter);
app.use("/api/demo", demoRouter);

//web app, only where this server also hosts it
const webDistDir = process.env.WEB_DIST_DIR;
if (webDistDir) app.use(serveWebApp(webDistDir));

//middlewares
app.use(errorHandler);

export { app };
