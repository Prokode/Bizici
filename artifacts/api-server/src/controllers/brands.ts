import type { Request, Response } from "express";
import { Brand, Product } from "@workspace/db";
import {
  MAX_BRAND_NAME_LENGTH,
  normalizeBrandName,
  parseBrandName,
} from "../lib/brand-name";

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

    const byKey = new Map<string, string>();
    for (const brand of registered) {
      const parsed = parseBrandName(brand.name);
      if (parsed.name) byKey.set(normalizeBrandName(parsed.name), parsed.name);
    }
    for (const value of existingProductBrands) {
      const parsed = parseBrandName(value);
      if (!parsed.name) continue;
      const key = normalizeBrandName(parsed.name);
      if (!byKey.has(key)) byKey.set(key, parsed.name);
    }

    const rawQuery = typeof req.query.q === "string" ? req.query.q.trim() : "";
    if (rawQuery.length > MAX_BRAND_NAME_LENGTH) {
      res.status(400).json({ error: "Brand query is too long" });
      return;
    }
    const query = normalizeBrandName(rawQuery);
    const names = [...byKey.values()]
      .filter((name) => !query || normalizeBrandName(name).includes(query))
      .sort((a, b) => a.localeCompare(b));
    res.json(names.map((name) => ({ name })));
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
