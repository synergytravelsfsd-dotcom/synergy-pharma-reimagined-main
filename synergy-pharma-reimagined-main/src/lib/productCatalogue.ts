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
  supplyStatement: string;
  packSize: string;
  description: string;
  imagePath: string;
};

export const catalogueCategories = catalogue.categories as { id: CatalogueCategoryId; title: string }[];
export const catalogueProducts = catalogue.products as CatalogueProduct[];

export const categorySupplyNotes: Record<CatalogueCategoryId, string> = {
  "nutritional-supplements": "All Nutricet products are imported from France. They are manufactured by Ceetal Laboratoires CMPC, France, and imported and marketed by Synergy Pharma.",
  biosecurity: "All biosecurity products are imported from France. They are manufactured by Ceetal Laboratoires CMPC, France, and imported and marketed by Synergy Pharma.",
  "feed-additives": "Elenco Tox is exported by Elenco Louvavel, Portugal, and imported and marketed by Synergy Pharma.",
  phytobiotics: "DigeMax EE and Eucalypsol are manufactured by Animal Health Concepts (AHC), Netherlands, and imported and distributed by Synergy Pharma.",
  "veterinary-medicines": "Maji-TM 40, Menthromag-B and Teflor 23 Liquid are manufactured by Majestic Pharma, Pakistan, and marketed by Synergy Pharma, Pakistan. Teno Flox 50 Liquid and Mag Flush Powder are manufactured by Inshal Pharmaceuticals, Pakistan, and marketed by Synergy Pharma.",
};

export function productsInCategory(category: CatalogueCategoryId) {
  return catalogueProducts.filter((product) => product.category === category);
}

export function supplyStatementFor(name?: string | null) {
  if (!name) return "";
  return catalogueProducts.find((product) => product.name === name)?.supplyStatement || "";
}
