import {
  GetAllHandler,
  GetByIdHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { ValidationError } from "@/lib/errors.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { cashSessionIdSchema } from "./cash-session.schemas.js";
import { cashSessionService } from "./cash-session.service.js";
import {
  CloseCashSessionData,
  GetAllCashSessionQuery,
  GetByIdCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

const getAllCashSessions: GetAllHandler<GetAllCashSessionQuery> = async (
  req,
  res,
) => {
  const sessions = await cashSessionService.getAll(
    req.validatedQuery as GetAllCashSessionQuery,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json(sessions);
};

const getCashSessionById: GetByIdHandler = async (req, res) => {
  const id = cashSessionIdSchema.safeParse(req.params.id);
  if (!id.success) {
    throw new ValidationError("Invalid cash session id.");
  }
  const session = await cashSessionService.getById(
    id.data,
    req.validatedQuery as GetByIdCashSessionQuery,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

const openCashSession: PostHandler<OpenCashSessionData> = async (req, res) => {
  const { data } = req.body;
  const session = await cashSessionService.open(data, req.auth!.user.id);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

const closeCashSession: PostHandler<CloseCashSessionData> = async (
  req,
  res,
) => {
  const id = cashSessionIdSchema.safeParse((req.params as { id: string }).id);
  if (!id.success) {
    throw new ValidationError("Invalid cash session id.");
  }
  const { data } = req.body;
  const session = await cashSessionService.close(
    id.data,
    data,
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

export {
  getAllCashSessions,
  getCashSessionById,
  openCashSession,
  closeCashSession,
};
