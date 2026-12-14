"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@ecoledigitale/ui";
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Input } from "@ecoledigitale/ui";
import { Plus, Loader2, Filter } from "lucide-react";
import { useRecommendations, useDeleteRecommendation } from "@/lib/rso/recommandations";
import { RecommendationCard } from "./RecommendationCard";
import { RecommendationForm } from "./RecommendationForm";
import type { RSORecommendation, RecommendationStatus, RecommendationPriority } from "@ecoledigitale/contracts/rso/recommandations/recommandation.contracts";

interface RecommendationListProps {
  activiteId?: number;
  installationId?: number;
  showCreateButton?: boolean;
  onRecommendationClick?: (recommendation: RSORecommendation) => void;
}

export function RecommendationList({
  activiteId,
  installationId,
  showCreateButton = true,
  onRecommendationClick,
}: RecommendationListProps) {
  const [filters, setFilters] = useState<{
    statut?: RecommendationStatus;
    priorite?: RecommendationPriority;
    enRetard?: boolean;
    page?: number;
  }>({ page: 1 });
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingRecommendation, setEditingRecommendation] = useState<RSORecommendation | null>(null);

  const { data, isLoading, error } = useRecommendations({
    activiteId,
    installationId,
    ...filters,
    limit: 20,
  });

  const deleteMutation = useDeleteRecommendation();

  const handleDelete = async (id: number) => {
    try {
      await deleteMutation.mutateAsync(id);
    } catch (error: any) {
      alert(error.message || tx("screens.common.erreurLorsDeLaSuppression2"));
    }
  };

  if (error) {
    return (
      <Card>
        <CardContent className="p-6">
          <p className="text-red-600">{txn("screens.common.erreur5", { message: error.message })}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5" />
              {tx("screens.common.filtres")}
            </CardTitle>
            {showCreateButton && activiteId && installationId && (
              <Button onClick={() => setCreateModalOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                {tx("screens.components.rso.recommandations.recommendationList.nouvelleRecommandation")}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-sm font-medium mb-2 block">{tx("screens.common.statut")}</label>
              <Select
                value={filters.statut || "all"}
                onValueChange={(value) =>
                  setFilters({ ...filters, statut: value === "all" ? undefined : (value as RecommendationStatus) })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.common.tousLesStatuts")}</SelectItem>
                  <SelectItem value="en_attente">{tx("screens.common.enAttente2")}</SelectItem>
                  <SelectItem value="en_cours">{tx("screens.common.enCours")}</SelectItem>
                  <SelectItem value="terminee">{tx("screens.common.terminee")}</SelectItem>
                  <SelectItem value="validee">{tx("screens.common.validee")}</SelectItem>
                  <SelectItem value="annulee">{tx("screens.common.annulee")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">{tx("screens.common.priorite")}</label>
              <Select
                value={filters.priorite || "all"}
                onValueChange={(value) =>
                  setFilters({ ...filters, priorite: value === "all" ? undefined : (value as RecommendationPriority) })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.components.rso.recommandations.recommendationList.toutesLesPriorites")}</SelectItem>
                  <SelectItem value="basse">{tx("screens.common.basse")}</SelectItem>
                  <SelectItem value="moyenne">{tx("screens.common.moyenne")}</SelectItem>
                  <SelectItem value="haute">{tx("screens.common.haute")}</SelectItem>
                  <SelectItem value="critique">{tx("screens.common.critique")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.enRetard || false}
                  onChange={(e) => setFilters({ ...filters, enRetard: e.target.checked || undefined })}
                  className="rounded"
                />
                <span className="text-sm">{tx("screens.components.rso.recommandations.recommendationList.enRetardUniquement")}</span>
              </label>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* List */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin" />
        </div>
      ) : data && data.recommandations.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data.recommandations.map((recommendation) => (
            <RecommendationCard
              key={recommendation.id}
              recommendation={recommendation}
              onEdit={setEditingRecommendation}
              onDelete={handleDelete}
              showActions={showCreateButton}
            />
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            {tx("screens.components.rso.recommandations.recommendationList.aucuneRecommandationTrouvee")}
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {data && data.pagination && data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {txn("screens.components.rso.recommandations.recommendationList.pageSurRecommandations", { page: data.pagination.page, totalPages: data.pagination.totalPages, pagination: data.pagination.total })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={data.pagination.page === 1}
              onClick={() => setFilters({ ...filters, page: (filters.page || 1) - 1 })}
            >
              {tx("screens.common.precedent")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={data.pagination.page >= data.pagination.totalPages}
              onClick={() => setFilters({ ...filters, page: (filters.page || 1) + 1 })}
            >
              {tx("screens.common.suivant")}
            </Button>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {activiteId && installationId && (
        <>
          <RecommendationForm
            open={createModalOpen}
            onClose={() => setCreateModalOpen(false)}
            activiteId={activiteId}
            installationId={installationId}
            onSuccess={() => {
              setCreateModalOpen(false);
            }}
          />
          <RecommendationForm
            open={!!editingRecommendation}
            onClose={() => setEditingRecommendation(null)}
            activiteId={activiteId}
            installationId={installationId}
            recommendation={editingRecommendation}
            onSuccess={() => {
              setEditingRecommendation(null);
            }}
          />
        </>
      )}
    </div>
  );
}

