import { Router, type IRouter } from "express";
import healthRouter from "./health";
import publicRouter from "./public";
import shopBrandPhotoRouter from "./shop-brand-photo";
import servicesPublicRouter from "./services-public";
import meRouter from "./me";
import shopsRouter from "./shops";
import productsRouter from "./products";
import servicesRouter from "./services";
import requestsRouter from "./requests";
import membersRouter from "./members";
import invitationsRouter from "./invitations";
import categoriesRouter from "./categories";
import countriesRouter from "./countries";
import citiesRouter from "./cities";
import discountsRouter from "./discounts";
import conversationsRouter from "./conversations";
import reviewsRouter from "./reviews";
import appointmentsRouter from "./appointments";
import adminRouter from "./admin";
import kycRouter from "./kyc";
import productPhotosRouter from "./product-photos";
import localPhotoUploadsRouter from "./local-photo-uploads";
import catalogLikesRouter from "./catalog-likes";
import engagementRouter from "./engagement";
import catalogReportsRouter from "./catalog-reports";
import brandsRouter from "./brands";

const router: IRouter = Router();

// Admin router MUST be mounted before any router that uses
// `router.use(requireAuth)` — those middlewares run on EVERY request that
// reaches them (Express middleware semantics), even for paths owned by a
// later router, which would otherwise reject our admin login as unauthorized.
router.use(adminRouter);
router.use(catalogReportsRouter);
// KYC router carries both admin and seller endpoints. Mounted right after
// adminRouter so its `/admin/kyc/*` paths are reached before any
// `requireAuth`-mounted router would intercept them.
router.use(kycRouter);
router.use(localPhotoUploadsRouter);
router.use(productPhotosRouter);
router.use(healthRouter);
router.use(publicRouter);
router.use(brandsRouter);
router.use(shopBrandPhotoRouter);
router.use(countriesRouter);
router.use(citiesRouter);
router.use(servicesPublicRouter);
router.use(catalogLikesRouter);
router.use(engagementRouter);
router.use(meRouter);
router.use(shopsRouter);
router.use(productsRouter);
router.use(servicesRouter);
router.use(requestsRouter);
router.use(membersRouter);
router.use(invitationsRouter);
router.use(categoriesRouter);
router.use(discountsRouter);
router.use(conversationsRouter);
router.use(reviewsRouter);
router.use(appointmentsRouter);

export default router;
