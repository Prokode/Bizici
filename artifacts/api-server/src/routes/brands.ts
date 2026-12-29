import { Router, type IRouter } from "express";
import { requireAuth, requireShopAccess } from "../lib/auth";
import { brandsController } from "../controllers/brands";

const router: IRouter = Router();

router.get("/public/brands", brandsController.list);
router.post(
  "/shops/:shopId/brands",
  requireAuth,
  requireShopAccess,
  brandsController.create,
);

export default router;
