import catalogue from "./catalogue.json";

export type CatalogueCategoryId =
  | "nutritional-supplements"
  | "biosecurity"
  | "feed-additives"
  | "phytobiotics"
  | "veterinary-medicines";

export type CatalogueProduct = {
  name: string;
  category: CatalogueCategoryId;
  manufacturerName: string;
  countryOfOrigin: string;
  packSize: string;
  description: string;
  imagePath: string;
};

export const catalogueCategories = catalogue.categories as { id: CatalogueCategoryId; title: string }[];
export const catalogueProducts = catalogue.products as CatalogueProduct[];

export function productsInCategory(category: CatalogueCategoryId) {
  return catalogueProducts.filter((product) => product.category === category);
}
