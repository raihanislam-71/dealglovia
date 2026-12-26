export type Stock = "in_stock" | "low_stock" | "out_of_stock";

export interface Category {
  id: string;
  parent_id: string | null;
  slug: string;
  name: string;
  icon: string;
  image_url: string | null;
  sort_order: number;
}

export interface Brand {
  id: string;
  slug: string;
  name: string;
}

export interface Section {
  id: string;
  title: string;
  badge_type: "text" | "discount" | "rating";
  badge_text: string | null;
  max_price: number | null;
  sort_order: number;
}

export interface Offer {
  id: string;
  retailer: string;
  price: number;
  shipping: number;
  total: number;
  stock: Stock;
  delivery: string;
  affiliate_url: string;
  last_checked: string;
}

export interface ProductPicture {
  url: string;
  /** Set only for pictures stored in Cloudinary. */
  public_id: string | null;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string;
  highlights: string[];
  category_id: string;
  subcategory_id: string | null;
  brand_id: string | null;
  rating: number | null;
  review_count: number;
  list_price: number | null;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  updated_at: string;
  /** 1 to 5 pictures; the first is the main one. */
  images: ProductPicture[];
  /** Sorted: available offers first, then lowest total price. */
  offers: Offer[];
  sections: { section_id: string; position: number }[];
}

export interface CatalogData {
  categories: Category[];
  brands: Brand[];
  sections: Section[];
  products: Product[];
}
