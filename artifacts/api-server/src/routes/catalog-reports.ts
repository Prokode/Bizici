import { Router, type IRouter } from "express";
import { requireAuth } from "../lib/auth";
import { requireAdmin, requireWriter } from "../lib/adminAuth";
import { catalogReportsController } from "../controllers/catalogReports";

const router: IRouter = Router();

router.post("/reports", requireAuth, catalogReportsController.create);
router.get(
  "/admin/reports",
  requireAdmin,
  catalogReportsController.listAdmin,
);
router.patch(
  "/admin/reports/:reportId",
  requireAdmin,
  requireWriter,
  catalogReportsController.updateStatus,
);

export default router;
