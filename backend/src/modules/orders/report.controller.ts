import type { RequestHandler } from "express";
import { SUCCESS_STATUS_CODES } from "@/utils/http.js";
import { reportService } from "./report.service.js";
import type { ReportQuery } from "./report.types.js";

const getSalesReport: RequestHandler = async (req, res) => {
  const { timeZone } = req.validatedQuery as ReportQuery;
  const report = await reportService.getSales(timeZone);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: report });
};

const getRevenueReport: RequestHandler = async (req, res) => {
  const { timeZone } = req.validatedQuery as ReportQuery;
  const report = await reportService.getRevenue(timeZone);
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: report });
};

export { getSalesReport, getRevenueReport };
