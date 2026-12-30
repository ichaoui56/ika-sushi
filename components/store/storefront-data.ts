import "server-only";
import { unstable_cache } from "next/cache";
import { getVisibleHeroSlides } from "../../features/hero/queries";
import { normalizeHeroTranslations } from "../../features/hero/translations";
import { getActiveCatalog } from "../../features/products/queries";
import { normalizeProductTags } from "../../features/products/tags";
import { normalizeProductTranslations } from "../../features/products/translations";
import { normalizeCategoryTranslations } from "../../features/categories/translations";
import { CACHE_TAGS } from "../../lib/cache-tags";
import type { HeroSlideContent } from "../pages/home/sections/HeroSection";
import type { CatalogCategory, CatalogProduct } from "./products";

async function loadStorefrontCatalog() {
  const records = await getActiveCatalog();
  const categories: CatalogCategory[] = records.map(({ id, name, translations }) => ({
    id,
    name,
    translations: normalizeCategoryTranslations(translations),
  }));
  const categoryById = new Map(categories.map((category) => [category.id, category]));
  const productsById = new Map<string, CatalogProduct>();

  for (const categoryRecord of records) {
    for (const { product } of categoryRecord.products) {
      if (productsById.has(product.id)) continue;

      const productCategories = product.categories
        .map(({ category: linkedCategory }) => categoryById.get(linkedCategory.id))
        .filter((linkedCategory): linkedCategory is CatalogCategory => linkedCategory !== undefined);
      const images = product.images.map(({ url }) => url);
      const primaryImage = product.images.find((image) => image.isPrimary) ?? product.images[0];
      const originalPrice = product.originalPriceMinor === null ? undefined : product.originalPriceMinor / 100;

      productsById.set(product.id, {
        id: product.id,
        slug: product.slug,
        name: product.name,
        translations: normalizeProductTranslations(product.translations),
        price: product.priceMinor / 100,
        currency: product.currency,
        image: primaryImage?.url ?? "",
        images,
        quantity: 1,
        description: product.description,
        shortDescription: product.shortDescription ?? undefined,
        tags: normalizeProductTags(product.tags),
        categories: productCategories.map(({ id }) => id),
        categoryDetails: productCategories,
        isBestSeller: product.isFeaturedBestSeller,
        isOnPromotion: product.isOnPromotion || (originalPrice !== undefined && originalPrice > product.priceMinor / 100),
        isAvailable: product.isAvailable,
        originalPrice,
        discountPercent: product.discountPercent === null ? undefined : Number(product.discountPercent),
      });
    }
  }

  const products = [...productsById.values()];
  return { categories, products };
}

export const getStorefrontCatalog = unstable_cache(
  loadStorefrontCatalog,
  ["storefront-catalog"],
  { revalidate: 60, tags: [CACHE_TAGS.storefront] },
);

const getCachedHeroSlides = unstable_cache(
  () => getVisibleHeroSlides(),
  ["storefront-hero-slides"],
  { revalidate: 60, tags: [CACHE_TAGS.storefront] },
);

export async function getHomeStorefrontData() {
  const [catalogResult, slidesResult] = await Promise.allSettled([
    getStorefrontCatalog(),
    getCachedHeroSlides(),
  ]);

  const catalog = catalogResult.status === "fulfilled"
    ? catalogResult.value
    : { categories: [] as CatalogCategory[], products: [] as CatalogProduct[] };
  const slides = slidesResult.status === "fulfilled" ? slidesResult.value : [];

  const heroSlides: HeroSlideContent[] = slides.map((slide) => ({
    id: slide.id,
    translations: normalizeHeroTranslations(slide.translations),
    eyebrow: slide.subtitle?.split("·")[0]?.trim() ?? "IKA SUSHI",
    badgeLine: slide.subtitle?.split("·")[1]?.trim() ?? "FRESH DAILY",
    titleLineOne: slide.title,
    titleLineTwo: "",
    description: slide.description ?? "Freshly prepared with care.",
    image: slide.imageUrl,
    imageAlt: slide.title,
    imagePosition: "center",
    ctaText: slide.ctaText ?? "COMMANDER",
    ctaDestination: slide.ctaDestination ?? (slide.product ? `/shop-single?product=${encodeURIComponent(slide.product.id)}` : "/food-menu"),
    associatedProduct: slide.product ? {
      id: slide.product.id,
      name: slide.product.name,
      translations: normalizeProductTranslations(slide.product.translations),
      price: slide.product.priceMinor / 100,
      currency: slide.product.currency,
    } : undefined,
  }));
  const bestSellers = catalog.products.filter((product) => product.isAvailable && product.isBestSeller);
  const promotions = catalog.products.filter((product) => product.isAvailable && product.isOnPromotion);

  if (heroSlides.length === 0) {
    heroSlides.push({
      id: "fallback-ika-sushi",
      eyebrow: "IKA SUSHI",
      badgeLine: "FRESH DAILY",
      titleLineOne: "IKA",
      titleLineTwo: "SUSHI",
      description: "Une expérience culinaire unique.",
      image: "/mobile-bg.png",
      imageAlt: "IKA Sushi",
      imagePosition: "center",
      ctaText: "COMMANDER",
      ctaDestination: "/checkout",
    });
  }

  return { ...catalog, heroSlides, bestSellers, promotions };
}