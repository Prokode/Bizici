import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
} from "./middlewares/clerkProxyMiddleware";
import router from "./routes";
import { logger } from "./lib/logger";
import {
  connectMongo,
  seedDefaultCategories,
  seedDemoShops,
} from "@workspace/db";
import { bootstrapRootAdmin } from "./lib/adminAuth";
import { seedCountries } from "../../../lib/db/src/seed";
import { isOriginAllowed, parseAllowedOrigins } from "./lib/cors";

const app: Express = express();

// Trust the platform proxy so that `req.ip` returns the real client IP
// (parsed from a verified `x-forwarded-for`) rather than the loopback
// address of the proxy. We trust exactly one hop — the Replit edge — to
// avoid letting a remote attacker spoof their IP by sending an
// `x-forwarded-for` header through an untrusted hop.
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

const allowedOrigins = parseAllowedOrigins(process.env.CORS_ALLOWED_ORIGINS);
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      callback(null, isOriginAllowed(origin, allowedOrigins));
    },
  }),
);
// Keep the default JSON limit for ordinary endpoints. The visual-search route
// has a dedicated 10MB parser; skip this parser there so the 100KB default
// does not reject its base64 image before the route-local parser can run.
const defaultJsonBodyParser = express.json();
app.use((req, res, next) => {
  if (req.method === "POST" && req.path === "/api/public/visual-search") {
    return next();
  }
  return defaultJsonBodyParser(req, res, next);
});
app.use(express.urlencoded({ extended: true }));

app.use(clerkMiddleware());

app.use("/api", router);

// Convert oversized route-local JSON bodies (notably visual-search photos)
// into a small, predictable response instead of Express's default HTML page.
app.use(
  (
    error: { status?: number; statusCode?: number; type?: string },
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    if (
      error.status === 413 ||
      error.statusCode === 413 ||
      error.type === "entity.too.large"
    ) {
      req.log.warn({ err: error }, "Request body exceeded the size limit");
      res.status(413).json({ error: "Request body too large" });
      return;
    }
    next(error);
  },
);

export const appReady = connectMongo().then(async () => {
  logger.info("MongoDB connected");

  try {
    await seedDefaultCategories();
    logger.info("Default categories ensured");
  } catch (err) {
    logger.error({ err }, "Failed to seed categories");
  }

  try {
    await seedCountries();
    logger.info("Countries ensured");
  } catch (err) {
    logger.error({ err }, "Failed to seed countries");
  }

  try {
    const { inserted } = await seedDemoShops();
    if (inserted > 0) {
      logger.info({ inserted }, "Demo shops seeded");
    }
  } catch (err) {
    logger.error({ err }, "Failed to seed demo shops");
  }
  try {
    await bootstrapRootAdmin();
  } catch (err) {
    logger.error({ err }, "Failed to bootstrap root admin");
  }
});

export default app;
