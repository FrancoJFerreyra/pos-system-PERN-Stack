import {
  GetAllHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { cashSessionService } from "./cash-session.service.js";
import {
  GetAllCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

const getAllCashSessions: GetAllHandler<GetAllCashSessionQuery> = async (
  req,
  res,
) => {
  const sessions = await cashSessionService.getAll(
    req.validatedQuery as GetAllCashSessionQuery,
  );
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: sessions });
};

const openCashSession: PostHandler<OpenCashSessionData> = async (req, res) => {
  const { data } = req.body;
  const session = await cashSessionService.open(data);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

export { getAllCashSessions, openCashSession };
