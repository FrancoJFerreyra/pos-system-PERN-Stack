import {
  GetAllHandler,
  PostHandler,
} from "@/common/http/route-handler-types.js";
import { SUCCESS_STATUS_CODES } from "../../utils/http.js";
import { authService } from "./auth.service.js";
import { CardLoginData, ChangePasswordData, LoginData } from "./auth.types.js";
import {
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
} from "./refresh-cookie.js";

const login: PostHandler<LoginData> = async (req, res) => {
  const { data } = req.body;
  const { refreshToken, expiresAt, ...session } = await authService.login(data);

  setRefreshCookie(res, refreshToken, expiresAt);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

const loginWithCard: PostHandler<CardLoginData> = async (req, res) => {
  const { data } = req.body;
  const { refreshToken, expiresAt, ...session } =
    await authService.loginWithCard(data);

  setRefreshCookie(res, refreshToken, expiresAt);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

const refresh: PostHandler = async (req, res) => {
  const { refreshToken, expiresAt, ...session } = await authService.refresh(
    readRefreshCookie(req),
  );

  setRefreshCookie(res, refreshToken, expiresAt);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: session });
};

const logout: PostHandler = async (req, res) => {
  await authService.logout(readRefreshCookie(req));

  clearRefreshCookie(res);
  res.status(SUCCESS_STATUS_CODES.DELETE).json({ data: null });
};

const getMe: GetAllHandler = async (req, res) => {
  const user = await authService.describe(req.auth!.user);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: user });
};

const changePassword: PostHandler<ChangePasswordData> = async (req, res) => {
  const { data } = req.body;
  await authService.changePassword(req.auth!, data);
  res.status(SUCCESS_STATUS_CODES.UPDATE).json({ data: null });
};

export { login, loginWithCard, refresh, logout, getMe, changePassword };
