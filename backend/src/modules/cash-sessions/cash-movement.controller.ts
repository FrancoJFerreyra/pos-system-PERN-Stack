import {
  GetByIdHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { cashMovementService } from "./cash-movement.service.js";
import {
  CreateCashMovementData,
  GetAllCashMovementQuery,
} from "./cash-movement.types.js";
import { parseCashSessionId } from "./cash-session.schemas.js";

const getCashMovements: GetByIdHandler = async (req, res) => {
  const movements = await cashMovementService.getAll(
    parseCashSessionId(req.params.id),
    req.validatedQuery as GetAllCashMovementQuery,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json(movements);
};

const createCashMovement: PostHandler<CreateCashMovementData> = async (
  req,
  res,
) => {
  const { data } = req.body;
  const movement = await cashMovementService.create(
    parseCashSessionId((req.params as { id: string }).id),
    data,
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: movement });
};

export { getCashMovements, createCashMovement };
