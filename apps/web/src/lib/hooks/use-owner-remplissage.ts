"use client";

import { tx } from "@/platform/i18n/tx";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { createApiHeaders } from "@/lib/api-utils";
import type { OwnerRemplissageResponse } from "@ecoledigitale/contracts";

export function useOwnerRemplissage(anneeScolaire?: string | null, filiereIds?: string[]) {
  const { data: session } = useSession();
  const tenantId = (session as { tenantId?: string } | null)?.tenantId ?? "no-tenant";

  // `URLSearchParams` plutôt qu'une concaténation : l'année et les filières
  // s'ajoutent indépendamment, et la clé de cache doit refléter les deux.
  const params = new URLSearchParams();
  if (anneeScolaire) params.set("anneeScolaire", anneeScolaire);
  if (filiereIds?.length) params.set("filiereIds", filiereIds.join(","));
  const qs = params.toString() ? `?${params.toString()}` : "";

  return useQuery<OwnerRemplissageResponse>({
    queryKey: ["owner-remplissage", tenantId, qs],
    queryFn: async () => {
      const res = await fetch(`/api/v1/owner/remplissage${qs}`, {
        headers: createApiHeaders(session),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { message?: string }).message || tx("screens.common.chargementImpossible2"));
      }
      return res.json();
    },
    enabled: !!session && tenantId !== "no-tenant",
    // Le bloc de filtres ne disparaît pas pendant qu'on change un filtre.
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
  });
}
