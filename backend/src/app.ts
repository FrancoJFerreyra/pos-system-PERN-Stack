import express from "express";
import cors from "cors";
import errorHandler from "@/middlewares/error-handler.js";
import productRouter from "@/modules/products/product.routes.js";
import categoryRouter from "@/modules/categories/category.routes.js";
import orderRouter from "@/modules/orders/order.routes.js";

const app = express();

app.use(
  cors({
    origin: "*",
  }),
);
app.use(express.json());

//routes
app.use("/api/products", productRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/orders", orderRouter);

//middlewares
app.use(errorHandler);

export { app };
