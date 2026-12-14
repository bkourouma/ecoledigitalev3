"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { Cycle, CycleStatus, CycleType } from "@ecoledigitale/contracts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Badge } from "@ecoledigitale/ui";
import { Calendar, Clock, GraduationCap, Settings } from "lucide-react";

interface CycleCardProps {
  cycle: Cycle;
  onEdit?: (cycle: Cycle) => void;
  onView?: (cycle: Cycle) => void;
}

const statusConfig: Record<CycleStatus, { label: string; variant: "default" | "secondary" | "success" | "warning" }> = {
  draft: { get label() { return tx("screens.common.brouillon"); }, variant: "secondary" },
  active: { get label() { return tx("screens.common.actif"); }, variant: "success" },
  archived: { get label() { return tx("screens.common.archive"); }, variant: "warning" },
};

const typeConfig: Record<CycleType, { label: string; icon: React.ReactNode }> = {
  academic: { get label() { return tx("screens.common.academique"); }, icon: <GraduationCap className="h-4 w-4" /> },
  professional: { get label() { return tx("screens.common.professionnel"); }, icon: <Settings className="h-4 w-4" /> },
  short: { get label() { return tx("screens.common.formationCourte"); }, icon: <Clock className="h-4 w-4" /> },
  certification: { get label() { return tx("screens.common.certification"); }, icon: <Calendar className="h-4 w-4" /> },
};

export function CycleCard({ cycle, onEdit, onView }: CycleCardProps) {
  const statusInfo = statusConfig[cycle.status];
  const typeInfo = typeConfig[cycle.type];

  return (
    <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => onView?.(cycle)}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg">{cycle.name}</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              {txn("screens.common.code3", { code: cycle.code })}
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Badge variant={statusInfo.variant}>
              {statusInfo.label}
            </Badge>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {typeInfo.icon}
          <span>{typeInfo.label}</span>
        </div>
        
        {cycle.certificationLevel && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <GraduationCap className="h-4 w-4" />
            <span>{txn("screens.components.academic.cycleCard.niveau", { certificationLevel: cycle.certificationLevel })}</span>
          </div>
        )}
        
        {cycle.description && (
          <p className="text-sm text-muted-foreground line-clamp-2">
            {cycle.description}
          </p>
        )}
        
        <div className="flex items-center justify-between pt-2 border-t">
          <span className="text-xs text-muted-foreground">
            {txn("screens.common.creeLe2", { value: new Date(cycle.createdAt).toLocaleDateString(formatLocale()) })}
          </span>
          
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                onEdit(cycle);
              }}
              className="text-xs text-primary hover:underline"
            >
              {tx("screens.common.modifier")}
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
