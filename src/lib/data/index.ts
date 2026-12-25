import "server-only";
import { cache } from "react";
import { isProduction, showPlaceholders, siteMode } from "../env";
import { publicClient } from "../supabase";
import * as placeholder from "./placeholder";
import type { Branch, Faq, LegalText, Plan, SiteFact, Trainer } from "./types";

async function rows<T>(table: string, columns: string, order: string, fallback: T[]): Promise<T[]> {
  // The landing page must keep building even if the database is down.
  if (siteMode() === "coming-soon") return [];
  const db = publicClient();
  // No database configured: previews use the seed; production shows nothing.
  if (!db) return isProduction() ? [] : fallback;
  const { data, error } = await db.from(table).select(columns).order(order);
  // Throwing keeps the last good page instead of publishing an empty one.
  if (error) throw new Error(`Could not read ${table}: ${error.message}`);
  return data as T[];
}

const confirmed = <T extends { is_placeholder: boolean }>(list: T[]) =>
  showPlaceholders() ? list : list.filter((r) => !r.is_placeholder);

export const getFacts = cache(async (): Promise<Partial<Record<string, string>>> => {
  const list = await rows<SiteFact>("site_facts", "key,value,is_placeholder", "key", placeholder.siteFacts);
  return Object.fromEntries(confirmed(list).map((f) => [f.key, f.value]));
});

export const getBranches = cache(async () =>
  confirmed(
    await rows<Branch>(
      "branches",
      "id,slug,name,area,address,postal_code,city,maps_query,opens_at,closes_at,phone,is_flagship,sort,is_placeholder",
      "sort",
      placeholder.branches,
    ),
  ),
);

export const getPlans = cache(async () =>
  confirmed(
    await rows<Plan>(
      "plans",
      "id,slug,type,program_slug,name,duration_months,price_inr,inclusions,highlight,sort,is_placeholder",
      "sort",
      placeholder.plans,
    ),
  ),
);

export const getFaqs = cache(async (section?: string) =>
  confirmed(
    await rows<Faq>("faqs", "id,section,question,answer,sort,is_placeholder", "sort", placeholder.faqs),
  ).filter((f) => !section || f.section === section),
);

export const getTrainers = cache(async () =>
  confirmed(
    await rows<Trainer>(
      "trainers",
      "id,slug,display_name,title,branch_id,years_experience,specialisms,program_slugs,bio,photo_path,is_manager,sort,is_placeholder",
      "sort",
      placeholder.trainers,
    ),
  ),
);

export const getLegalText = cache(async (type: LegalText["type"]) => {
  const list = await rows<LegalText>(
    "legal_texts",
    "id,type,version,title,body,consent_label,is_placeholder,published_at",
    "published_at",
    placeholder.legalTexts,
  );
  return confirmed(list).filter((t) => t.type === type).at(-1) ?? null;
});
