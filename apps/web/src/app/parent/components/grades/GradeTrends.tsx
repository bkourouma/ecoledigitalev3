'use client';

import { tx } from "@/platform/i18n/tx";
import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { TrendingUp, Filter, AlertCircle } from 'lucide-react';
import { GradeTrendData } from '@ecoledigitale/contracts';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';

interface GradeTrendsProps {
  trends: GradeTrendData[] | null;
  isLoading?: boolean;
  error?: Error | null;
  children?: Array<{ id: string; name: string }>;
  courses?: Array<{ id: string; name: string }>;
  selectedChildId?: string;
  selectedCourseId?: string;
  selectedPeriod?: 'week' | 'month' | 'semester';
  onChildChange?: (childId: string | undefined) => void;
  onCourseChange?: (courseId: string | undefined) => void;
  onPeriodChange?: (period: 'week' | 'month' | 'semester') => void;
  onDateRangeChange?: (startDate: string | undefined, endDate: string | undefined) => void;
}

export function GradeTrends({
  trends,
  isLoading,
  error,
  children,
  courses,
  selectedChildId,
  selectedCourseId,
  selectedPeriod = 'month',
  onChildChange,
  onCourseChange,
  onPeriodChange,
  onDateRangeChange,
}: GradeTrendsProps) {
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Handle child filter change
  const handleChildChange = (value: string) => {
    if (onChildChange) {
      onChildChange(value === 'all' ? undefined : value);
    }
  };

  // Handle course filter change
  const handleCourseChange = (value: string) => {
    if (onCourseChange) {
      onCourseChange(value === 'all' ? undefined : value);
    }
  };

  // Handle period change
  const handlePeriodChange = (value: string) => {
    if (onPeriodChange) {
      onPeriodChange(value as 'week' | 'month' | 'semester');
    }
  };

  // Handle date range change
  const handleDateRangeChange = () => {
    if (onDateRangeChange) {
      onDateRangeChange(
        startDate ? new Date(startDate).toISOString() : undefined,
        endDate ? new Date(endDate).toISOString() : undefined
      );
    }
  };

  // Prepare chart data
  const chartData = trends?.map((trend) => ({
    period: trend.periodLabel,
    average: trend.averageGrade,
    count: trend.gradeCount,
  })) || [];

  // Loading state with skeleton
  if (isLoading) {
    return (
      <Card aria-label={tx("screens.parent.components.grades.gradeTrends.chargementDeLEvolutionDesNotes")}>
        <CardHeader>
          <CardTitle>{tx("screens.parent.components.grades.gradeTrends.evolutionDesNotes")}</CardTitle>
          <CardDescription>{tx("screens.parent.components.grades.gradeTrends.chargementDesTendances")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {/* Filter skeletons */}
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-4">
                <Filter className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <Skeleton className="h-4 w-16" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ))}
              </div>
            </div>
            {/* Chart skeleton */}
            <div className="mt-6">
              <Skeleton className="h-[400px] w-full rounded-lg" />
            </div>
            {/* Summary stats skeletons */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="rounded-lg border border-border p-4">
                  <Skeleton className="h-4 w-32 mb-2" />
                  <Skeleton className="h-8 w-24" />
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Error state with retry option
  if (error) {
    return (
      <Card role="alert" aria-live="polite">
        <CardHeader>
          <CardTitle>{tx("screens.parent.components.grades.gradeTrends.evolutionDesNotes")}</CardTitle>
          <CardDescription>{tx("screens.parent.components.grades.gradeTrends.erreurLorsDuChargementDesTendances")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <AlertCircle className="mx-auto mb-4 h-12 w-12 text-destructive" aria-hidden="true" />
            <p className="mb-2 text-lg font-semibold text-destructive">{tx("screens.parent.components.grades.gradeTrends.erreurLorsDuChargementDesTendances")}</p>
            <p className="mb-4 text-sm text-muted-foreground">{error.message || tx("screens.parent.components.grades.gradeTrends.uneErreurEstSurvenueLorsDu")}</p>
            <Button
              onClick={() => window.location.reload()}
              variant="outline"
              aria-label={tx("screens.parent.components.grades.gradeTrends.reessayerDeChargerLesTendances")}
            >
              {tx("screens.common.reessayer")}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Empty state
  if (!trends || trends.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.parent.components.grades.gradeTrends.evolutionDesNotes")}</CardTitle>
          <CardDescription>{tx("screens.common.aucuneDonneeDisponible")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="py-8 text-center text-muted-foreground">
            <TrendingUp className="mx-auto mb-4 h-12 w-12 text-muted-foreground/50" />
            <p>{tx("screens.parent.components.grades.gradeTrends.ilNYAPasAssez")}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{tx("screens.parent.components.grades.gradeTrends.evolutionDesNotes")}</CardTitle>
        <CardDescription>{tx("screens.parent.components.grades.gradeTrends.visualisationDeLaProgressionDesNotes")}</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <div className="mb-6 space-y-4">
          <div className="flex items-center gap-2 mb-4">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold text-foreground">{tx("screens.common.filtres")}</h3>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            {/* Child Filter */}
            {children && children.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="child-filter">{tx("screens.common.enfant2")}</Label>
                <Select
                  value={selectedChildId || 'all'}
                  onValueChange={handleChildChange}
                >
                  <SelectTrigger id="child-filter">
                    <SelectValue placeholder={tx("screens.common.tousLesEnfants")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tx("screens.common.tousLesEnfants")}</SelectItem>
                    {children.map((child, index) => (
                      <SelectItem key={`grade-trends-child-${index}`} value={child.id}>
                        {child.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Course Filter */}
            {courses && courses.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="course-filter">{tx("screens.common.cours")}</Label>
                <Select
                  value={selectedCourseId || 'all'}
                  onValueChange={handleCourseChange}
                >
                  <SelectTrigger id="course-filter">
                    <SelectValue placeholder={tx("screens.common.tousLesCours")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{tx("screens.common.tousLesCours")}</SelectItem>
                    {courses.map((course, index) => (
                      <SelectItem key={`grade-trends-course-${index}`} value={course.id}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Period Filter */}
            <div className="space-y-2">
              <Label htmlFor="period-filter">{tx("screens.common.periode")}</Label>
              <Select
                value={selectedPeriod || 'month'}
                onValueChange={handlePeriodChange}
              >
                <SelectTrigger id="period-filter">
                  <SelectValue placeholder={tx("screens.common.mois")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="week">{tx("screens.common.semaine")}</SelectItem>
                  <SelectItem value="month">{tx("screens.common.mois")}</SelectItem>
                  <SelectItem value="semester">{tx("screens.common.semestre")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Start Date Filter */}
            <div className="space-y-2">
              <Label htmlFor="start-date">{tx("screens.common.dateDeDebut2")}</Label>
              <Input
                id="start-date"
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (e.target.value && endDate) {
                    onDateRangeChange?.(
                      new Date(e.target.value).toISOString(),
                      new Date(endDate).toISOString()
                    );
                  }
                }}
              />
            </div>

            {/* End Date Filter */}
            <div className="space-y-2">
              <Label htmlFor="end-date">{tx("screens.common.dateDeFin")}</Label>
              <Input
                id="end-date"
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  if (startDate && e.target.value) {
                    onDateRangeChange?.(
                      new Date(startDate).toISOString(),
                      new Date(e.target.value).toISOString()
                    );
                  }
                }}
              />
            </div>
          </div>
        </div>

        {/* Chart */}
        <div className="mt-6 rounded-lg border border-border bg-muted/20 p-2">
          <ResponsiveContainer width="100%" height={400}>
            <LineChart data={chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148, 163, 184, 0.25)" />
              <XAxis
                dataKey="period"
                angle={-45}
                textAnchor="end"
                height={80}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground) / 0.9)' }}
                stroke="hsl(var(--border))"
              />
              <YAxis
                domain={[0, 20]}
                label={{ value: tx("screens.parent.components.grades.gradeTrends.noteSur20"), angle: -90, position: 'insideLeft', fill: 'hsl(var(--muted-foreground))' }}
                tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground) / 0.9)' }}
                stroke="hsl(var(--border))"
              />
              <Tooltip
                formatter={(value: number) => [`${value.toFixed(2)} / 20`, 'Moyenne']}
                labelFormatter={(label) => tx("screens.parent.components.grades.gradeTrends.periode", { label })}
                contentStyle={{
                  backgroundColor: 'hsl(var(--popover))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))',
                }}
              />
              <Legend wrapperStyle={{ color: 'hsl(var(--foreground))' }} />
              <Line
                type="monotone"
                dataKey="average"
                stroke="rgb(52 211 153)"
                strokeWidth={2}
                name="Moyenne"
                dot={{ r: 4, fill: 'rgb(52 211 153)' }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Summary Stats */}
        {trends.length > 0 && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="rounded-lg border border-border bg-sky-500/10 p-4">
              <div className="mb-1 text-sm text-muted-foreground">{tx("screens.parent.components.grades.gradeTrends.periodesAnalysees")}</div>
              <div className="text-2xl font-bold text-sky-400">{trends.length}</div>
            </div>
            <div className="rounded-lg border border-border bg-emerald-500/10 p-4">
              <div className="mb-1 text-sm text-muted-foreground">{tx("screens.parent.components.grades.gradeTrends.moyenneActuelle")}</div>
              <div className="text-2xl font-bold text-emerald-400">
                {trends[trends.length - 1]?.averageGrade.toFixed(2) || '0.00'} / 20
              </div>
            </div>
            <div className="rounded-lg border border-border bg-violet-500/10 p-4">
              <div className="mb-1 text-sm text-muted-foreground">{tx("screens.parent.components.grades.gradeTrends.totalDeNotes")}</div>
              <div className="text-2xl font-bold text-violet-400">
                {trends.reduce((sum, trend) => sum + trend.gradeCount, 0)}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

