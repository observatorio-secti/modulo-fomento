import type { Pesquisador } from "../core/entities/pesquisador";
import type { PaginatedResponse } from "../core/types/common";
import { API_BASE, requestJson } from "./http";

export function getResearchersPage(
  page: number,
  size: number,
  search = "",
  signal?: AbortSignal,
): Promise<PaginatedResponse<Pesquisador>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (search.trim()) params.set("termo", search.trim());
  return requestJson(`${API_BASE}/pesquisadores/?${params.toString()}`, signal);
}

export function getResearcher(id: string, signal?: AbortSignal): Promise<Pesquisador> {
  return requestJson(`${API_BASE}/pesquisadores/${encodeURIComponent(id)}`, signal);
}

export interface ResearcherRegion {
  territory?: string;
  city?: string;
}

/** Bolsistas cadastrados em um território de identidade ou município. */
export function getResearchersByRegion(
  { territory = "", city = "" }: ResearcherRegion,
  page = 1,
  size = 20,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Pesquisador>> {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (territory.trim()) params.append("territorio_identidade", territory.trim());
  if (city.trim()) params.append("cidade", city.trim());
  return requestJson(`${API_BASE}/pesquisadores/?${params.toString()}`, signal);
}
