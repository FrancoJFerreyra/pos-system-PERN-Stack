import {
  GetByIdHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { parseOrderId } from "./refund.schemas.js";
import { refundService } from "./refund.service.js";
import { CreateRefundData } from "./refund.types.js";

const getRefundable: GetByIdHandler = async (req, res) => {
  const refundable = await refundService.getRefundable(
    parseOrderId(req.params.id),
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: refundable });
};

const createRefund: PostHandler<CreateRefundData> = async (req, res) => {
  const { data } = req.body;
  const refund = await refundService.create(
    parseOrderId((req.params as { id: string }).id),
    data,
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: refund });
};

export { getRefundable, createRefund };
