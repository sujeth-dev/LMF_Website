import type { MetadataRoute } from "next";
import { onlinePrograms } from "@/content/programs";
import { strengthTraining } from "@/content/strength-training";
import { isIndexable, siteUrl } from "@/lib/env";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!isIndexable()) return [];
  const programs = [strengthTraining, ...onlinePrograms].map((p) => `/programs/${p.slug}`);
  return ["", "/gym-training", "/online-coaching", "/programs", ...programs, "/locations", "/about", "/contact", "/health-disclaimer"].map((path) => ({ url: siteUrl() + path }));
}
