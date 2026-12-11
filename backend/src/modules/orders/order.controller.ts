import {
  GetAllHandler,
  GetByIdHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { orderService } from "./order.service.js";
import {
  CreateOrderData,
  GetAllOrderQuery,
  GetByIdOrderQuery,
} from "./order.types.js";

const getAllOrders: GetAllHandler<GetAllOrderQuery> = async (req, res) => {
  const orders = await orderService.getAll(
    req.validatedQuery as GetAllOrderQuery,
    req.auth!.user.role,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json(orders);
};

const getOrderById: GetByIdHandler = async (req, res) => {
  const { id } = req.params;
  const query = req.validatedQuery as GetByIdOrderQuery;
  const order = await orderService.getById(
    Number(id),
    query,
    req.auth!.user.role,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: order });
};

const createOrder: PostHandler<CreateOrderData> = async (req, res, next) => {
  const { data } = req.body;
  try {
    const order = await orderService.create(data, req.auth!.user.id);
    res.status(SUCCESS_STATUS_CODES.GET).json({ data: order });
  } catch (error) {
    next(error);
  }
};

export { getAllOrders, getOrderById, createOrder };
