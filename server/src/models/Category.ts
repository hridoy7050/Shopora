import { Schema, model, Document } from 'mongoose';

export interface ICategory extends Document {
  name: string;
  slug: string;
  titleEn?: string;
  titleBn?: string;
  nameEn?: string;
  iconName?: string;
  parentCategoryId?: string | null;
  description?: string;
  image?: string;
  order?: number;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, trim: true, unique: true, lowercase: true },
    titleEn: { type: String, trim: true, maxlength: 100 },
    titleBn: { type: String, trim: true, maxlength: 100 },
    nameEn: { type: String, trim: true, maxlength: 100 },
    iconName: { type: String, trim: true, maxlength: 60 },
    parentCategoryId: {
      type: String,
      ref: 'Category',
      default: null,
      index: true,
    },
    description: { type: String, trim: true, maxlength: 500 },
    image: { type: String },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const Category = model<ICategory>('Category', categorySchema);
