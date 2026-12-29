import { Schema, model, models, type InferSchemaType, type Model, Types } from "mongoose";

const BrandSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    normalizedName: { type: String, required: true, unique: true },
  },
  { timestamps: true },
);

export type BrandDoc = InferSchemaType<typeof BrandSchema> & {
  _id: Types.ObjectId;
};

export const Brand: Model<BrandDoc> =
  (models.Brand as Model<BrandDoc>) || model<BrandDoc>("Brand", BrandSchema);
