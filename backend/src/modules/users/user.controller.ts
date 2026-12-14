import { ApiDefaultParams } from "@/common/http/api-types.js";
import {
  DeleteHandler,
  GetAllHandler,
  GetByIdHandler,
  PatchHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { MAX_ID } from "@/common/validations/limits.js";
import { ResourceNotFoundError } from "@/lib/errors.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { userService } from "./user.service.js";
import {
  CreateUserData,
  GetAllUserQuery,
  ResetPasswordData,
  UpdateUserData,
} from "./user.types.js";

/** A value that cannot be an id names no user. */
function toUserId(param: string) {
  const id = Number(param);
  if (!/^\d+$/.test(param) || id < 1 || id > MAX_ID) {
    throw new ResourceNotFoundError("User", { id: param });
  }
  return id;
}

const getAllUsers: GetAllHandler<GetAllUserQuery> = async (req, res) => {
  const users = await userService.getAll(req.validatedQuery as GetAllUserQuery);
  res.status(SUCCESS_STATUS_CODES.GET).json(users);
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

const updateUser: PatchHandler<ApiDefaultParams, UpdateUserData> = async (
  req,
  res,
) => {
  const { data } = req.body;
  const user = await userService.update(
    toUserId(req.params.id),
    data,
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.UPDATE).json({ data: user });
};

const resetUserPassword: PatchHandler<
  ApiDefaultParams,
  ResetPasswordData
> = async (req, res) => {
  const { data } = req.body;
  await userService.resetPassword(
    toUserId(req.params.id),
    data.password,
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.UPDATE).json({ data: null });
};

const deleteUser: DeleteHandler = async (req, res) => {
  const user = await userService.delete(
    toUserId(req.params.id),
    req.auth!.user.id,
  );
  res.status(SUCCESS_STATUS_CODES.DELETE).json({ data: user });
};

export {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  resetUserPassword,
  deleteUser,
};
