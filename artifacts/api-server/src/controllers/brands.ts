import type { Request, Response } from "express";
import { Brand, Product } from "@workspace/db";
import {
  MAX_BRAND_NAME_LENGTH,
  normalizeBrandName,
  parseBrandName,
} from "../lib/brand-name";
import { buildBrandOptions } from "../lib/brand-catalog";

export async function ensureCanonicalBrand(name: string): Promise<string> {
  const normalizedName = normalizeBrandName(name);
  await Brand.init();
  try {
    const brand = await Brand.findOneAndUpdate(
      { normalizedName },
      { $setOnInsert: { name, normalizedName } },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    )
      .select("name")
      .lean();
    if (!brand) throw new Error("Brand could not be saved");
    return brand.name;
  } catch (error) {
    if ((error as { code?: number })?.code !== 11000) throw error;
    const existing = await Brand.findOne({ normalizedName }).select("name").lean();
    if (!existing) throw error;
    return existing.name;
  }
}

export const brandsController = {
  list: async (req: Request, res: Response) => {
    const [registered, existingProductBrands] = await Promise.all([
      Brand.find({}).select("name").sort({ name: 1 }).lean(),
      Product.distinct("brand", {
        deletedAt: null,
        brand: { $type: "string", $ne: "" },
      }),
    ]);

    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (rawQuery.length > MAX_BRAND_NAME_LENGTH) {
      res.status(400).json({ error: "Brand query is too long" });
      return;
    }
    res.json(
      buildBrandOptions(
        registered.map((brand) => brand.name),
        existingProductBrands,
        rawQuery,
      ),
    );
  },

  create: async (req: Request, res: Response) => {
    const parsed = parseBrandName(req.body?.name);
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    if (!parsed.name) {
      res.status(400).json({ error: "name required" });
      return;
    }
    const name = await ensureCanonicalBrand(parsed.name);
    res.json({ name });
  },
};
