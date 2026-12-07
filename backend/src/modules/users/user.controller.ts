import { ApiDefaultParams } from "@/common/http/api-types.js";
import {
  GetAllHandler,
  GetByIdHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { MAX_ID } from "@/common/validations/limits.js";
import { ResourceNotFoundError } from "@/lib/errors.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { userService } from "./user.service.js";
import { CreateUserData } from "./user.types.js";

/** A value that cannot be an id names no user. */
function toUserId(param: string) {
  const id = Number(param);
  if (!Number.isInteger(id) || id < 1 || id > MAX_ID) {
    throw new ResourceNotFoundError("User", { id: param });
  }
  return id;
}

const getAllUsers: GetAllHandler = async (_req, res) => {
  const users = await userService.getAll();
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: users });
};

const getUserById: GetByIdHandler<ApiDefaultParams> = async (req, res) => {
  const user = await userService.getById(toUserId(req.params.id));
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: user });
};

const createUser: PostHandler<CreateUserData> = async (req, res) => {
  const { data } = req.body;
  const user = await userService.create(data);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: user });
};

export { getAllUsers, getUserById, createUser };
