// Shapes match the database columns the public site may read.
export type PlanType = "online" | "gym";

export type SiteFact = { key: string; value: string; is_placeholder: boolean };

export type Branch = {
  id: string;
  slug: string;
  name: string;
  area: string;
  address: string | null;
  postal_code: string | null;
  city: string;
  maps_query: string;
  opens_at: string | null;
  closes_at: string | null;
  phone: string | null;
  is_flagship: boolean;
  sort: number;
  is_placeholder: boolean;
};

export type Plan = {
  id: string;
  slug: string;
  type: PlanType;
  program_slug: string | null;
  name: string;
  duration_months: number;
  price_inr: number | null;
  inclusions: string[];
  highlight: string | null;
  sort: number;
  is_placeholder: boolean;
};

export type Faq = {
  id: string;
  section: string;
  question: string;
  answer: string;
  sort: number;
  is_placeholder: boolean;
};

export type Trainer = {
  id: string;
  slug: string;
  display_name: string;
  title: string;
  branch_id: string | null;
  years_experience: string | null;
  specialisms: string[];
  program_slugs: string[];
  bio: string | null;
  photo_path: string | null;
  is_manager: boolean;
  sort: number;
  is_placeholder: boolean;
};

export type LegalText = {
  id: string;
  type: "waiver" | "terms";
  version: string;
  title: string;
  body: string;
  consent_label: string | null;
  is_placeholder: boolean;
  published_at: string;
};
