"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import Link from "next/link";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Loader2,
  Wallet,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { createApiHeaders } from "@/lib/api-utils";
import { useCurrentTeacherId } from "@/lib/hooks/use-current-teacher";

type TeacherCourseRow = {
  assignmentCreatedAt?: string | null;
  className?: string | null;
  courseCode?: string | null;
  courseId: string;
  courseName: string;
  hoursValidated?: number | null;
  materialsCount?: number | null;
  status?: string | null;
};

type TeachingHourRow = {
  className?: string | null;
  courseName?: string | null;
  date: string;
  duration?: number | null;
  endTime?: string | null;
  id: string;
  sessionType?: string | null;
  startTime?: string | null;
  status?: string | null;
  validated?: boolean;
};

type TeachingHoursResponse = {
  data?: TeachingHourRow[];
  totals?: {
    pendingHours?: number;
    totalHours?: number;
    validatedHours?: number;
  };
};

type TeacherPaymentRow = {
  approvedAt?: string | null;
  calculatedAt?: string | null;
  id: string;
  paidAt?: string | null;
  periodName?: string | null;
  status: string;
  totalAmount?: number | null;
};

type TeacherPaymentsResponse = {
  data?: TeacherPaymentRow[];
};

function toNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatMoney(value: number): string {
  return `${new Intl.NumberFormat(formatLocale(), {
    maximumFractionDigits: 0,
  }).format(Math.round(value))} FCFA`;
}

function formatShortDate(value?: string | null): string {
  if (!value) return "Date inconnue";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Date inconnue";
  }

  return new Intl.DateTimeFormat(formatLocale(), {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function courseStatusLabel(status?: string | null): string {
  switch (status) {
    case "active":
      return tx("screens.common.actif");
    case "completed":
      return tx("screens.teacher.dashboard.page.termine");
    case "pending":
      return tx("screens.common.enAttente2");
    case "paused":
      return tx("screens.common.suspendu");
    default:
      return tx("screens.teacher.dashboard.page.attribue");
  }
}

function hourStatusLabel(status?: string | null, validated?: boolean): string {
  if (validated) return tx("screens.teacher.dashboard.page.validee");

  switch ((status || "").toLowerCase()) {
    case "completed":
      return tx("screens.teacher.dashboard.page.validee");
    case "pending":
      return tx("screens.common.enAttente2");
    case "draft":
      return tx("screens.common.brouillon");
    case "rejected":
      return tx("screens.teacher.dashboard.page.rejetee");
    default:
      return tx("screens.common.session");
  }
}

function dedupeCourses(courses: TeacherCourseRow[]): TeacherCourseRow[] {
  const byCourseId = new Map<string, TeacherCourseRow>();

  courses.forEach((course) => {
    const existing = byCourseId.get(course.courseId);

    if (!existing) {
      byCourseId.set(course.courseId, course);
      return;
    }

    const currentIsActive = course.status === "active";
    const existingIsActive = existing.status === "active";

    if (currentIsActive && !existingIsActive) {
      byCourseId.set(course.courseId, course);
      return;
    }

    const currentDate = new Date(course.assignmentCreatedAt ?? 0).getTime();
    const existingDate = new Date(existing.assignmentCreatedAt ?? 0).getTime();

    if (currentDate > existingDate) {
      byCourseId.set(course.courseId, course);
    }
  });

  return Array.from(byCourseId.values());
}

function SummaryMetric({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm font-semibold text-foreground">{value}</span>
    </div>
  );
}

export default function TeacherDashboardPage() {
  const { data: session, status } = useSession();
  const {
    data: teacherId,
    isLoading: isLoadingTeacherProfile,
    error: teacherProfileError,
  } = useCurrentTeacherId();
  const roles = (session as { roles?: string[] } | null)?.roles ?? [];
  const isTeacher =
    Array.isArray(roles) &&
    roles.some((role) => ["teacher", "enseignant"].includes(String(role).toLowerCase()));
  const userId =
    ((session as { userId?: string } | null)?.userId ??
      (session?.user as { id?: string } | undefined)?.id) ||
    "";
  const teacherName =
    ((session?.user as { firstName?: string } | undefined)?.firstName ??
      session?.user?.name ??
      "Enseignant") || "Enseignant";

  const headers = useMemo(() => {
    if (!session) return null;
    return createApiHeaders(session, userId ? { "X-User-Id": userId } : undefined);
  }, [session, userId]);
  const hasTeacherProfile = Boolean(teacherId);

  const coursesQuery = useQuery<TeacherCourseRow[]>({
    queryKey: ["teacher-dashboard-courses", teacherId, (session as { tenantId?: string } | null)?.tenantId],
    queryFn: async () => {
      const response = await fetch("/api/teacher/courses", {
        headers: headers || undefined,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(
          (error as { message?: string }).message || tx("screens.teacher.dashboard.page.impossibleDeChargerLesCoursDe")
        );
      }

      return response.json();
    },
    enabled: !!headers && hasTeacherProfile && isTeacher,
    retry: false,
    staleTime: 60 * 1000,
  });

  const hoursQuery = useQuery<TeachingHoursResponse>({
    queryKey: ["teacher-dashboard-hours", teacherId, (session as { tenantId?: string } | null)?.tenantId],
    queryFn: async () => {
      const response = await fetch("/api/teacher/attendance", {
        headers: headers || undefined,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(
          (error as { message?: string }).message || tx("screens.teacher.dashboard.page.impossibleDeChargerLesHeuresD")
        );
      }

      return response.json();
    },
    enabled: !!headers && hasTeacherProfile && isTeacher,
    retry: false,
    staleTime: 60 * 1000,
  });

  const paymentsQuery = useQuery<TeacherPaymentsResponse>({
    queryKey: ["teacher-dashboard-payments", teacherId, (session as { tenantId?: string } | null)?.tenantId],
    queryFn: async () => {
      const response = await fetch("/api/v1/teacher-payments", {
        headers: headers || undefined,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(
          (error as { message?: string }).message || tx("screens.teacher.dashboard.page.impossibleDeChargerLesPaiementsDe")
        );
      }

      return response.json();
    },
    enabled: !!headers && hasTeacherProfile && isTeacher,
    retry: false,
    staleTime: 60 * 1000,
  });

  if (status === "loading" || isLoadingTeacherProfile) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
        {tx("screens.teacher.dashboard.page.chargementDuTableauDeBord")}
      </div>
    );
  }

  if (!session) {
    redirect("/login");
  }

  if (!isTeacher) {
    redirect("/");
  }

  if (teacherId === null) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              {tx("screens.teacher.dashboard.page.profilEnseignantIntrouvable")}
            </CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.ceCompteABienUnAcces")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              {tx("screens.teacher.dashboard.page.veuillezContacterLAdministrateurPourRattache")}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/teacher/profile" className="inline-flex">
                <Badge variant="outline" className="px-3 py-2">
                  {tx("screens.teacher.dashboard.page.ouvrirMonProfil")}
                </Badge>
              </Link>
              <Link href="/teacher/settings" className="inline-flex">
                <Badge variant="outline" className="px-3 py-2">
                  {tx("screens.teacher.dashboard.page.ouvrirLesParametres")}
                </Badge>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (teacherProfileError) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-4">
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="text-base text-red-700">{tx("screens.common.erreur")}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-red-700">
            {teacherProfileError instanceof Error
              ? teacherProfileError.message
              : tx("screens.teacher.dashboard.page.impossibleDeVerifierLeProfilEnseignant")}
          </CardContent>
        </Card>
      </div>
    );
  }

  const uniqueCourses = dedupeCourses(coursesQuery.data ?? []);
  const teachingHours = hoursQuery.data?.data ?? [];
  const hourTotals = hoursQuery.data?.totals;
  const payments = paymentsQuery.data?.data ?? [];

  const totalValidatedHours =
    toNumber(hourTotals?.validatedHours) ||
    teachingHours
      .filter((hour) => hour.validated || hour.status === "completed")
      .reduce((sum, hour) => sum + toNumber(hour.duration), 0);
  const totalPendingHours =
    toNumber(hourTotals?.pendingHours) ||
    teachingHours
      .filter((hour) => ["pending", "draft"].includes(String(hour.status || "").toLowerCase()))
      .reduce((sum, hour) => sum + toNumber(hour.duration), 0);
  const totalHours = toNumber(hourTotals?.totalHours) || totalValidatedHours + totalPendingHours;
  const totalSupports = uniqueCourses.reduce(
    (sum, course) => sum + toNumber(course.materialsCount),
    0
  );
  const activeCourses = uniqueCourses.filter((course) => course.status === "active").length;
  const coveredClasses = new Set(
    uniqueCourses.map((course) => (course.className || "").trim()).filter(Boolean)
  ).size;

  const totalPaid = payments
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + toNumber(payment.totalAmount), 0);
  const totalPendingPayments = payments
    .filter((payment) =>
      ["pending", "processing", "calculated", "approved"].includes(payment.status)
    )
    .reduce((sum, payment) => sum + toNumber(payment.totalAmount), 0);
  const paidCount = payments.filter((payment) => payment.status === "paid").length;
  const latestPayment = [...payments]
    .sort((left, right) => {
      const leftDate = new Date(left.paidAt ?? left.approvedAt ?? left.calculatedAt ?? 0).getTime();
      const rightDate = new Date(right.paidAt ?? right.approvedAt ?? right.calculatedAt ?? 0).getTime();
      return rightDate - leftDate;
    })
    .find((payment) => Boolean(payment.paidAt || payment.approvedAt || payment.calculatedAt));

  const highlightedCourses = [...uniqueCourses]
    .sort((left, right) => {
      if ((left.status === "active") !== (right.status === "active")) {
        return left.status === "active" ? -1 : 1;
      }

      const leftDate = new Date(left.assignmentCreatedAt ?? 0).getTime();
      const rightDate = new Date(right.assignmentCreatedAt ?? 0).getTime();
      return rightDate - leftDate;
    })
    .slice(0, 5);

  const recentHours = [...teachingHours]
    .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime())
    .slice(0, 5);

  const kpis = [
    {
      title: tx("screens.common.coursActifs"),
      value: String(activeCourses || uniqueCourses.length),
      hint: tx("screens.teacher.dashboard.page.coursActuellementEnCharge"),
      icon: BookOpen,
    },
    {
      title: tx("screens.teacher.dashboard.page.heuresValidees"),
      value: `${totalValidatedHours}h`,
      hint: tx("screens.teacher.dashboard.page.hEncoreEnAttente", { totalPendingHours }),
      icon: CheckCircle2,
    },
    {
      title: tx("screens.teacher.dashboard.page.chargeTotale"),
      value: `${totalHours}h`,
      hint: tx("screens.teacher.dashboard.page.sessionSRecensees", { teachingHoursLength: teachingHours.length }),
      icon: Clock3,
    },
    {
      title: tx("screens.teacher.dashboard.page.paiementsVerses"),
      value: formatMoney(totalPaid),
      hint: tx("screens.teacher.dashboard.page.enAttente", { totalPendingPayments: formatMoney(totalPendingPayments) }),
      icon: Wallet,
    },
  ];

  const hasAnyError = Boolean(coursesQuery.error || hoursQuery.error || paymentsQuery.error);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">{tx("screens.common.tableauDeBord2")}</h2>
        <p className="text-muted-foreground whitespace-nowrap text-sm md:text-base">
          {txn("screens.teacher.dashboard.page.vueRapideDeLActiviteDe", { teacherName })}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.title}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {item.title}
                  </CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-semibold tracking-tight">{item.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.hint}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("screens.teacher.dashboard.page.coursEnAvant")}</CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.vosCoursLesPlusRecentsOu")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {coursesQuery.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {tx("screens.common.chargementDesCours")}
              </div>
            ) : coursesQuery.error ? (
              <p className="text-sm text-muted-foreground">
                {tx("screens.teacher.dashboard.page.lesCoursNeSontPasDisponibles")}
              </p>
            ) : highlightedCourses.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {tx("screens.teacher.dashboard.page.aucunCoursNEstEncoreRattache")}
              </p>
            ) : (
              <div className="space-y-3">
                {highlightedCourses.map((course) => (
                  <div
                    key={course.courseId}
                    className="rounded-xl border border-border bg-muted/30 p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">{course.courseName}</p>
                        <p className="text-sm text-muted-foreground">
                          {course.className || tx("screens.teacher.dashboard.page.classeNonRenseignee")}
                          {course.courseCode ? ` - ${course.courseCode}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline">{courseStatusLabel(course.status)}</Badge>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Badge variant="outline">
                        {txn("screens.teacher.dashboard.page.support", { materialsCount: toNumber(course.materialsCount), value: toNumber(course.materialsCount) > 1 ? "s" : "" })}
                      </Badge>
                      <Badge variant="outline">{txn("screens.teacher.dashboard.page.hRemontees", { hoursValidated: toNumber(course.hoursValidated) })}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("screens.teacher.dashboard.page.heuresRecentes")}</CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.suiviDesDernieresSessionsRemonteesPar")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hoursQuery.isLoading ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {tx("screens.common.chargementDesHeures")}
              </div>
            ) : hoursQuery.error ? (
              <p className="text-sm text-muted-foreground">
                {tx("screens.teacher.dashboard.page.lesHeuresDEnseignementNeSont")}
              </p>
            ) : recentHours.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <CalendarDays className="h-4 w-4" />
                {tx("screens.teacher.dashboard.page.aucuneSessionRecente")}
              </div>
            ) : (
              <div className="space-y-3">
                {recentHours.map((hour) => (
                  <div key={hour.id} className="rounded-xl border border-border bg-muted/30 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="font-medium text-foreground">
                          {hour.courseName || tx("screens.teacher.dashboard.page.sessionDEnseignement")}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {hour.className || tx("screens.teacher.dashboard.page.classeNonRenseignee")}
                          {hour.startTime && hour.endTime ? ` - ${hour.startTime} - ${hour.endTime}` : ""}
                        </p>
                      </div>
                      <Badge variant="outline">
                        {hourStatusLabel(hour.status, hour.validated)}
                      </Badge>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                      <span>{formatShortDate(hour.date)}</span>
                      <span>{toNumber(hour.duration)}h</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("screens.teacher.dashboard.page.chargeDEnseignement")}</CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.repartitionRapideDeVotreActivitePedagogique")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <SummaryMetric label={tx("screens.teacher.dashboard.page.coursUniques")} value={String(uniqueCourses.length)} />
            <SummaryMetric label={tx("screens.common.classesCouvertes")} value={String(coveredClasses)} />
            <SummaryMetric label={tx("screens.teacher.dashboard.page.supportsPublies")} value={String(totalSupports)} />
            <SummaryMetric label={tx("screens.teacher.dashboard.page.sessionsRemontees")} value={String(teachingHours.length)} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("screens.teacher.dashboard.page.syntheseFinanciere")}</CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.lectureRapideDeVosReglementsEt")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <SummaryMetric label={tx("screens.teacher.dashboard.page.paiementsRegles")} value={String(paidCount)} />
            <SummaryMetric label={tx("screens.teacher.dashboard.page.montantPaye")} value={formatMoney(totalPaid)} />
            <SummaryMetric label={tx("screens.teacher.dashboard.page.montantEnAttente")} value={formatMoney(totalPendingPayments)} />
            <SummaryMetric
              label={tx("screens.teacher.dashboard.page.derniereEcheance")}
              value={latestPayment?.periodName || "Aucune"}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{tx("screens.teacher.dashboard.page.accesRapides")}</CardTitle>
            <CardDescription>
              {tx("screens.teacher.dashboard.page.raccourcisVersLesEcransEnseignantLes")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link
              href="/teacher/courses"
              className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-muted-foreground" />
                {tx("screens.common.mesCours2")}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link
              href="/teacher/hours"
              className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-muted-foreground" />
                {tx("screens.teacher.dashboard.page.mesHeures")}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
            <Link
              href="/teacher/payments"
              className="flex items-center justify-between rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm text-foreground transition-colors hover:bg-muted/50"
            >
              <span className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                {tx("screens.common.mesPaiements2")}
              </span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" />
            </Link>
          </CardContent>
        </Card>
      </div>

      {hasAnyError ? (
        <Card className="border-amber-200 bg-amber-50">
          <CardContent className="flex items-center gap-3 pt-6 text-sm text-amber-800">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            {tx("screens.teacher.dashboard.page.certainesDonneesDuDashboardNOnt")}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
