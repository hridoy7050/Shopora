import { Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { Category } from '../models/Category.js';
import { Product } from '../models/Product.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { AuthRequest } from '../middleware/auth.js';
import { recordActivity } from '../utils/activityLog.js';

// GET /api/categories — list main categories with their subcategories (public)
export const getCategories = asyncHandler(async (_req: AuthRequest, res: Response) => {
  const rows = await Category.find().sort({ order: 1, name: 1 });
  const all = rows.map((category) => category.toObject());
  const childrenByParent = new Map<string, typeof all>();
  for (const category of all) {
    if (!category.parentCategoryId) continue;
    const parentId = String(category.parentCategoryId);
    childrenByParent.set(parentId, [
      ...(childrenByParent.get(parentId) ?? []),
      category,
    ]);
  }
  const categories = all.map((category) =>
    category.parentCategoryId
      ? category
      : {
          ...category,
          subcategories: childrenByParent.get(String(category._id)) ?? [],
        },
  );
  res.json({ success: true, count: all.length, categories });
});

const categorySchema = z.object({
  name: z.string().trim().min(1).max(100),
  slug: z.string().trim().min(1).max(100).toLowerCase(),
  nameEn: z.string().trim().max(100).optional(),
  titleEn: z.string().trim().max(100).optional(),
  titleBn: z.string().trim().max(100).optional(),
  description: z.string().trim().max(500).optional(),
  image: z.string().optional(),
  iconName: z.string().trim().max(60).optional(),
  parentCategoryId: z.string().nullable().optional(),
  order: z.number().optional(),
});

const validateParent = async (
  parentCategoryId: string | null | undefined,
  categoryId?: string,
) => {
  if (parentCategoryId === undefined || parentCategoryId === null || parentCategoryId === '') {
    return null;
  }
  if (!isValidObjectId(parentCategoryId) || parentCategoryId === categoryId) {
    throw new AppError('Choose a valid main category.', 400);
  }
  const parent = await Category.findById(parentCategoryId);
  if (!parent || parent.parentCategoryId) {
    throw new AppError('Subcategories must belong directly to a main category.', 400);
  }
  return String(parent._id);
};

const categoryAliases = (category: {
  slug: string;
  name: string;
  nameEn?: string;
  titleEn?: string;
  titleBn?: string;
}) =>
  [category.slug, category.name, category.nameEn, category.titleEn, category.titleBn]
    .filter((value): value is string => Boolean(value));

const categoryHasProducts = (id: string, aliases: string[]) =>
  Product.exists({
    $or: [
      { mainCategoryId: id },
      { subcategoryId: id },
      { category: { $in: aliases } },
      { categoryBn: { $in: aliases } },
    ],
  });

// POST /api/categories — create a category (admin only)
export const createCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(`Invalid category data: ${parsed.error.issues[0]?.message || 'validation failed'}`, 400);
  }
  const parentCategoryId = await validateParent(parsed.data.parentCategoryId);
  if (await Category.exists({ slug: parsed.data.slug })) {
    throw new AppError('A category with this slug already exists', 409);
  }

  const category = await Category.create({
    ...parsed.data,
    parentCategoryId,
    nameEn: parsed.data.nameEn ?? parsed.data.titleEn,
    titleEn: parsed.data.titleEn ?? parsed.data.nameEn,
  });
  await recordActivity(req, {
    actionType: 'create',
    module: 'categories',
    description: `Created category "${category.name}".`,
    targetId: String(category._id),
    targetName: category.name,
    newValues: {
      title: category.name,
      slug: category.slug,
      parentCategoryId: category.parentCategoryId,
    },
  });
  res.status(201).json({ success: true, category });
});

// PATCH /api/categories/:id — update a category (admin only)
export const updateCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const parsed = categorySchema.partial().safeParse(req.body);
  if (!parsed.success) {
    throw new AppError(`Invalid category data: ${parsed.error.issues[0]?.message || 'validation failed'}`, 400);
  }
  const previous = await Category.findById(req.params.id);
  if (!previous) throw new AppError('Category not found', 404);
  if (
    parsed.data.slug &&
    await Category.exists({ slug: parsed.data.slug, _id: { $ne: previous._id } })
  ) {
    throw new AppError('A category with this slug already exists', 409);
  }

  const parentCategoryId = parsed.data.parentCategoryId === undefined
    ? undefined
    : await validateParent(parsed.data.parentCategoryId, String(previous._id));
  if (parentCategoryId && !previous.parentCategoryId) {
    const [hasChildren, hasProducts] = await Promise.all([
      Category.exists({ parentCategoryId: String(previous._id) }),
      categoryHasProducts(String(previous._id), categoryAliases(previous)),
    ]);
    if (hasChildren || hasProducts) {
      throw new AppError('A main category with products or subcategories cannot be converted to a subcategory.', 409);
    }
  }
  if (previous.parentCategoryId && parentCategoryId === null) {
    const [hasChildren, hasProducts] = await Promise.all([
      Category.exists({ parentCategoryId: String(previous._id) }),
      categoryHasProducts(String(previous._id), categoryAliases(previous)),
    ]);
    if (hasChildren || hasProducts) {
      throw new AppError('A subcategory with products or child categories cannot be converted to a main category.', 409);
    }
  }

  const updateData = {
    ...parsed.data,
    ...(parentCategoryId !== undefined ? { parentCategoryId } : {}),
    ...(parsed.data.nameEn !== undefined ? { titleEn: parsed.data.titleEn ?? parsed.data.nameEn } : {}),
    ...(parsed.data.titleEn !== undefined && parsed.data.nameEn === undefined
      ? { nameEn: parsed.data.titleEn }
      : {}),
  };
  const category = await Category.findByIdAndUpdate(req.params.id, updateData, {
    new: true,
    runValidators: true,
  });
  if (!category) throw new AppError('Category not found', 404);

  if (previous.slug !== category.slug || previous.name !== category.name) {
    await Product.updateMany(
      { category: { $in: categoryAliases(previous) } },
      { $set: { category: category.slug, categoryBn: category.name } },
    );
  }
  if (previous.name !== category.name) {
    await Product.updateMany(
      { mainCategoryId: String(category._id), subcategoryId: { $exists: false } },
      { $set: { categoryBn: category.name } },
    );
    await Product.updateMany(
      { subcategoryId: String(category._id) },
      { $set: { categoryBn: category.name } },
    );
  }
  if (parentCategoryId && String(previous.parentCategoryId ?? '') !== parentCategoryId) {
    await Product.updateMany(
      { subcategoryId: String(category._id) },
      { $set: { mainCategoryId: parentCategoryId } },
    );
  }
  await recordActivity(req, {
    actionType: 'update',
    module: 'categories',
    description: `Updated category "${category.name}".`,
    targetId: String(category._id),
    targetName: category.name,
    previousValues: { title: previous.name, slug: previous.slug },
    newValues: { title: category.name, slug: category.slug },
  });
  res.json({ success: true, category });
});

// DELETE /api/categories/:id — delete only when products/children are absent
export const deleteCategory = asyncHandler(async (req: AuthRequest, res: Response) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new AppError('Category not found', 404);

  if (!category.parentCategoryId && await Category.exists({ parentCategoryId: String(category._id) })) {
    throw new AppError('Delete or move this category’s subcategories before deleting the main category.', 409);
  }
  if (await categoryHasProducts(String(category._id), categoryAliases(category))) {
    throw new AppError('This category has products assigned. Reassign them before deleting it.', 409);
  }
  await category.deleteOne();
  await recordActivity(req, {
    actionType: 'delete',
    module: 'categories',
    description: `Deleted category "${category.name}".`,
    targetId: String(category._id),
    targetName: category.name,
    previousValues: { title: category.name, slug: category.slug },
  });
  res.json({ success: true, message: 'Category deleted' });
});
