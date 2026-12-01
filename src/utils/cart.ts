import { CartItem } from "../types";

/** Variant choices a customer makes on the product page. */
export interface CartItemOptions {
  selectedModel?: string;
  selectedSize?: string;
  selectedColor?: string;
  selectedVariantKey?: string;
  selectedVariantId?: string;
  selectedVariantAttributes?: Record<string, string>;
  selectedVariantSku?: string;
  selectedVariantImage?: string;
  selectedVariantPrice?: number;
  selectedVariantRegularPrice?: number;
  selectedVariantSalePrice?: number;
}

export const getProductVariantKey = (attributes: Record<string, string>) =>
  JSON.stringify(
    Object.fromEntries(
      Object.entries(attributes).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    ),
  );

export const getCartItemVariant = (item: CartItem) => {
  const variants = item.product.variants || [];
  return (
    (item.selectedVariantId
      ? variants.find(
          (variant) =>
            (variant.id || variant.key) === item.selectedVariantId,
        )
      : undefined) ||
    variants.find((variant) => variant.key === item.selectedVariantKey)
  );
};

export const getCartItemPrice = (item: CartItem) => {
  const variant = getCartItemVariant(item);
  return (
    item.selectedVariantPrice ??
    (variant ? (variant.salePrice ?? variant.regularPrice) : item.product.price)
  );
};

export const getCartItemImage = (item: CartItem) =>
  item.selectedVariantImage ||
  getCartItemVariant(item)?.images?.[0] ||
  item.product.image;

export const getCartItemStockQty = (item: CartItem) =>
  getCartItemVariant(item)?.stockQty ?? item.product.stockQty ?? 0;

/**
 * One cart line = product + all selected variant choices.
 * "T-shirt / M / Red" and "T-shirt / L / Red" are two different lines.
 */
export const getCartLineKey = (
  item: Pick<
    CartItem,
    | "product"
    | "selectedModel"
    | "selectedSize"
    | "selectedColor"
    | "selectedVariantKey"
    | "selectedVariantId"
  >,
): string =>
  [
    item.product.id,
    item.selectedModel || "",
    item.selectedSize || "",
    item.selectedColor || "",
    item.selectedVariantId || item.selectedVariantKey || "",
  ].join("::");
