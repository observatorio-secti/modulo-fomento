const SIMCC_API_BASE: string = (import.meta.env.VITE_SIMCC_API_URL ?? "").replace(/\/+$/, "");

/**
 * Endereço da foto do pesquisador no SIMCC, buscada pelo identificador Lattes.
 * Sem `VITE_SIMCC_API_URL` ou sem Lattes, devolve `null` e a interface mostra
 * o ícone no lugar da foto.
 */
export function researcherImageUrl(lattesId: string | null | undefined): string | null {
  const id = lattesId?.trim();
  if (!SIMCC_API_BASE || !id) return null;
  return `${SIMCC_API_BASE}/v2/researcher/${encodeURIComponent(id)}/image`;
}

/**
 * Endereço da página de perfil do pesquisador no SIMCC, buscada pelo ID do pesquisador.
 * Sem `VITE_SIMCC_API_URL` ou sem id, devolve `null`.
 */
export function simccProfileUrl(researcherId: string | null | undefined): string | null {
  const id = researcherId?.trim();
  if (!SIMCC_API_BASE || !id) return null;
  const baseWeb = SIMCC_API_BASE.replace(/\/api$/, "");
  return `${baseWeb}/pesquisadores/${encodeURIComponent(id)}`;
}

/**
 * Endereço do currículo Lattes.
 */
export function lattesProfileUrl(lattesId: string | null | undefined): string | null {
  const id = lattesId?.trim();
  if (!id) return null;
  return `https://busca-cv-lattes.cnpq.br/curriculo/${encodeURIComponent(id)}`;
}
