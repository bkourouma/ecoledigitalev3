"use client";

import { tx } from "@/platform/i18n/tx";
import { Card, CardContent, CardHeader, CardTitle } from "@ecoledigitale/ui";
import { AlertCircle, CheckCircle, Clock, TrendingUp, AlertTriangle } from "lucide-react";
import { useRecommendationStats } from "@/lib/rso/recommandations";

interface RecommendationStatsProps {
  installationId?: number;
}

export function RecommendationStats({ installationId }: RecommendationStatsProps) {
  const { data: stats, isLoading } = useRecommendationStats(installationId);

  if (isLoading || !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <div className="h-20 bg-gray-200 animate-pulse rounded" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const statsItems = [
    {
      title: tx("screens.common.total"),
      value: stats.total,
      icon: TrendingUp,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: tx("screens.common.enAttente2"),
      value: stats.enAttente,
      icon: Clock,
      color: "text-gray-600",
      bgColor: "bg-gray-50",
    },
    {
      title: tx("screens.common.enCours"),
      value: stats.enCours,
      icon: AlertCircle,
      color: "text-blue-600",
      bgColor: "bg-blue-50",
    },
    {
      title: tx("screens.common.terminees"),
      value: stats.terminees,
      icon: CheckCircle,
      color: "text-green-600",
      bgColor: "bg-green-50",
    },
    {
      title: tx("screens.common.validees"),
      value: stats.validees,
      icon: CheckCircle,
      color: "text-purple-600",
      bgColor: "bg-purple-50",
    },
    {
      title: tx("screens.common.enRetard2"),
      value: stats.enRetard,
      icon: AlertTriangle,
      color: "text-red-600",
      bgColor: "bg-red-50",
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {statsItems.map((item) => {
        const Icon = item.icon;
        return (
          <Card key={item.title}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{item.title}</CardTitle>
              <Icon className={`h-4 w-4 ${item.color}`} />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${item.color}`}>{item.value}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

