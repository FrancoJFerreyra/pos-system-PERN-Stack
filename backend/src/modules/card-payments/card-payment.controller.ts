import { PostHandler } from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { cardPaymentService } from "./card-payment.service.js";
import { CreateIntentData } from "./card-payment.types.js";

const createIntent: PostHandler<CreateIntentData> = async (req, res, next) => {
  const { data } = req.body;
  try {
    const intent = await cardPaymentService.createIntent(data.amount);
    res.status(SUCCESS_STATUS_CODES.GET).json({ data: intent });
  } catch (error) {
    next(error);
  }
};

export { createIntent };
