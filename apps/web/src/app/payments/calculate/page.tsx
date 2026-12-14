"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { Calculator, RefreshCcw, Users, DollarSign, Clock, Settings } from "lucide-react";
import { createApiHeaders } from "@/lib/api-utils";
import { useActiveAcademicYear } from "@/lib/hooks/use-academic-years";

interface PaymentPeriod {
  id: string;
  name: string;
  periodStart: string;
  periodEnd: string;
  status: "draft" | "active" | "closed" | "archived";
}

interface Teacher {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

interface ValidatedHour {
  id: string;
  teacherId: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  hoursValidated: number;
  hourlyRate?: number;
  amount?: number;
  date?: string; // Session date
}

interface TeacherPaymentConfig {
  id: string;
  teacherId: string;
  configType: 'salary' | 'hourly' | 'mixed';
  monthlySalary?: number;
  annualSalary?: number;
  defaultHourlyRate?: number;
}

interface PaymentCalculation {
  teacherId: string;
  teacherName: string;
  configType: 'salary' | 'hourly' | 'mixed';
  salaryAmount?: number;
  hourlyDetails: ValidatedHour[];
  totalHourlyAmount: number;
  bonusAmount: number;
  deductions: number;
  totalAmount: number;
}

interface BatchPaymentResult {
  teacherId?: string;
  teacherName?: string;
  status: "calculated" | "skipped" | "error" | string;
  paymentId?: string;
  paymentType?: "salary" | "hourly" | "mixed" | string;
  baseAmount?: number;
  overtimeAmount?: number;
  bonusAmount?: number;
  deductions?: number;
  regularHours?: number;
  overtimeHours?: number;
  totalHours?: number;
  totalAmount?: number;
  currency?: string;
  // Motif d'exclusion (feature 031) : sans lui, un enseignant non payé est
  // indiscernable d'un enseignant hors périmètre.
  skipReason?: "NO_CONFIG" | "NO_HOURS" | "OUT_OF_SCOPE" | "PAYMENT_LOCKED" | "NO_RATE_RESOLVED" | string;
  hoursBySource?: { academique?: number; professionnel?: number };
  error?: string;
  message?: string;
}

interface CalcResponse {
  data: {
    calculated: number;
    skipped: number;
    errors: number;
    results: BatchPaymentResult[];
  };
}

const FRENCH_MONTH_INDEX: Record<string, number> = {
  janvier: 0,
  fevrier: 1,
  février: 1,
  mars: 2,
  avril: 3,
  mai: 4,
  juin: 5,
  juillet: 6,
  aout: 7,
  août: 7,
  septembre: 8,
  octobre: 9,
  novembre: 10,
  decembre: 11,
  décembre: 11,
};

const parsePeriodRangeFromName = (name: string): { fromDate: string; toDate: string } | null => {
  const trimmed = name.trim().toLowerCase();
  const match = trimmed.match(/^([a-zàâçéèêëîïôûùüÿñæœ]+)\s+(\d{4})$/i);
  if (!match) return null;

  const monthToken = match[1];
  const year = Number(match[2]);
  const monthIndex = FRENCH_MONTH_INDEX[monthToken];
  if (!Number.isFinite(year) || monthIndex === undefined) return null;

  const start = new Date(Date.UTC(year, monthIndex, 1));
  const end = new Date(Date.UTC(year, monthIndex + 1, 0));
  return {
    fromDate: start.toISOString().split("T")[0],
    toDate: end.toISOString().split("T")[0],
  };
};

const normalizePeriodDates = (period: PaymentPeriod): { fromDate: string; toDate: string } => {
  const dbFromDate = period.periodStart.split("T")[0];
  const dbToDate = period.periodEnd.split("T")[0];
  const from = new Date(period.periodStart);
  const to = new Date(period.periodEnd);
  const fromMonth = from.getUTCMonth();
  const toMonth = to.getUTCMonth();
  const fromYear = from.getUTCFullYear();
  const toYear = to.getUTCFullYear();

  const parsedFromName = parsePeriodRangeFromName(period.name);
  if (!parsedFromName) {
    return { fromDate: dbFromDate, toDate: dbToDate };
  }

  const nameFrom = new Date(parsedFromName.fromDate);
  const nameMonth = nameFrom.getUTCMonth();
  const nameYear = nameFrom.getUTCFullYear();
  const dbAlignedWithName =
    fromMonth === nameMonth &&
    toMonth === nameMonth &&
    fromYear === nameYear &&
    toYear === nameYear;

  return dbAlignedWithName ? { fromDate: dbFromDate, toDate: dbToDate } : parsedFromName;
};

const statusColors: Record<PaymentPeriod["status"], string> = {
  draft: "bg-gray-100 text-gray-800",
  active: "bg-green-100 text-green-800",
  closed: "bg-blue-100 text-blue-800",
  archived: "bg-red-100 text-red-800",
};

// Helper function to format FCFA amounts
const formatFCFA = (amount: number) => {
  return new Intl.NumberFormat(formatLocale(), {
    style: 'decimal',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount) + ' FCFA';
};

/**
 * Motifs d'exclusion du calcul (feature 031). Chacun appelle une action
 * différente du gestionnaire — d'où l'intérêt de les distinguer plutôt que
 * d'afficher « ignoré ».
 */
const SKIP_REASON_LABELS: Record<string, string> = {
  get NO_CONFIG() { return tx("screens.payments.calculate.page.sansConfiguration"); },
  get NO_HOURS() { return tx("screens.payments.calculate.page.aucuneHeure"); },
  get OUT_OF_SCOPE() { return tx("screens.payments.calculate.page.horsPerimetre"); },
  get PAYMENT_LOCKED() { return tx("screens.payments.calculate.page.paiementVerrouille"); },
  get NO_RATE_RESOLVED() { return tx("screens.payments.calculate.page.tarifIntrouvable"); },
};

const toNumber = (value: unknown) => {
  const numberValue = typeof value === "number" ? value : Number(value || 0);
  return Number.isFinite(numberValue) ? numberValue : 0;
};

const formatPaymentType = (type?: string) => {
  if (type === "salary") return "Salaire";
  if (type === "hourly") return "Horaire";
  if (type === "mixed") return "Mixte";
  return "-";
};

export default function CalculatePaymentsPage() {
  const { data: activeAcademicYearData } = useActiveAcademicYear();
  const activeAcademicYearId = activeAcademicYearData?.data?.id;
  const [periods, setPeriods] = useState<PaymentPeriod[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [selectedPeriodId, setSelectedPeriodId] = useState<string>("");
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [paymentCalculation, setPaymentCalculation] = useState<PaymentCalculation | null>(null);
  const [allTeachersPreview, setAllTeachersPreview] = useState<PaymentCalculation[]>([]);
  const [loadingAllTeachersPreview, setLoadingAllTeachersPreview] = useState(false);
  const [result, setResult] = useState<CalcResponse["data"] | null>(null);
  // Check if there are teachers without payment configs
  const [teachersWithoutConfigs, setTeachersWithoutConfigs] = useState<string[]>([]);
  // Check if there are teachers who already have payments for the selected period
  const [teachersWithExistingPayments, setTeachersWithExistingPayments] = useState<string[]>([]);
  const [recalculateExisting, setRecalculateExisting] = useState(false);
  // Périmètre de collecte des heures (feature 031). « Tous » par défaut : le
  // bulletin d'un enseignant intervenant dans les deux modules doit les cumuler.
  const [calculationScope, setCalculationScope] = useState<"all" | "academique" | "professionnel">("all");
  const { toast } = useToast();

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const [pRes, tRes] = await Promise.all([
          fetch("/api/v1/simple-payment-periods", { headers: createApiHeaders() }),
          fetch("/api/v1/teachers", { headers: createApiHeaders() }),
        ]);
        if (pRes.ok) {
          const p = await pRes.json();
          setPeriods(p.data || []);
          if (!selectedPeriodId && p.data?.length) setSelectedPeriodId(p.data[0].id);
        } else {
          toast({ title: tx("screens.common.erreur"), description: tx("screens.payments.calculate.page.impossibleDeChargerLesPeriodes"), variant: "destructive" });
        }
        if (tRes.ok) {
          const t = await tRes.json();
          setTeachers(t.data || []);
        } else {
          toast({ title: tx("screens.common.erreur"), description: tx("screens.common.impossibleDeChargerLesEnseignants"), variant: "destructive" });
        }
      } catch (e) {
        toast({ title: tx("screens.common.erreur"), description: tx("screens.common.erreurDeConnexion"), variant: "destructive" });
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [activeAcademicYearId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Load payment calculation when teacher is selected
  useEffect(() => {
    if (selectedTeacherId && selectedTeacherId !== "ALL" && selectedPeriodId) {
      loadTeacherPaymentCalculation();
    } else {
      setPaymentCalculation(null);
    }
  }, [selectedTeacherId, selectedPeriodId]);

  const teacherNameById = useMemo(() =>
    Object.fromEntries(teachers.map((t) => [t.id, `${t.firstName} ${t.lastName}`])), [teachers]
  );

  // Filter teachers to show only those available for payment calculation
  const availableTeachers = useMemo(() => {
    return teachers.filter(teacher => {
      // Exclude teachers without payment configs
      if (teachersWithoutConfigs.includes(teacher.id)) {
        return false;
      }
      // Exclude teachers who already have payments for this period
      if (teachersWithExistingPayments.includes(teacher.id)) {
        return false;
      }
      return true;
    });
  }, [teachers, teachersWithoutConfigs, teachersWithExistingPayments]);

  const teachersToCalculate = useMemo(() => {
    if (selectedTeacherId !== "ALL") {
      return availableTeachers.filter((teacher) => teacher.id === selectedTeacherId);
    }

    if (recalculateExisting) {
      return teachers.filter((teacher) => !teachersWithoutConfigs.includes(teacher.id));
    }

    return availableTeachers;
  }, [availableTeachers, recalculateExisting, selectedTeacherId, teachers, teachersWithoutConfigs]);

  const buildTeacherPaymentCalculation = async (teacherId: string): Promise<PaymentCalculation | null> => {
    const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
    const teacher = teachers.find((t) => t.id === teacherId);

    if (!selectedPeriod || !teacher) return null;

    const { fromDate, toDate } = normalizePeriodDates(selectedPeriod);
    const configRes = await fetch(`/api/v1/teacher-payment-configs/teacher/${teacherId}/current?date=${toDate}`, {
      headers: createApiHeaders(),
    });

    if (!configRes.ok) return null;

    const configData = await configRes.json();
    const config = configData.data;

    if (!config) {
      return {
        teacherId,
        teacherName: `${teacher.firstName} ${teacher.lastName}`,
        configType: "salary",
        salaryAmount: 0,
        hourlyDetails: [],
        totalHourlyAmount: 0,
        bonusAmount: 0,
        deductions: 0,
        totalAmount: 0,
      };
    }

    const attendanceRes = await fetch(`/api/teacher/attendance?fromDate=${fromDate}&toDate=${toDate}&teacherId=${teacherId}`, {
      headers: { "Content-Type": "application/json" },
    });

    let validatedHours: ValidatedHour[] = [];
    if (attendanceRes.ok) {
      const attendanceData = await attendanceRes.json();
      const defaultHourlyRate = config.defaultHourlyRate || 15000;

      if (Array.isArray(attendanceData.data)) {
        validatedHours = attendanceData.data
          .filter((session: any) => session.validated && session.duration > 0)
          .map((session: any, index: number) => {
            const duration = toNumber(session.duration);
            const hourlyRate = defaultHourlyRate || toNumber(session.hourlyRate);

            return {
              id: session.id || `session-${index}`,
              teacherId,
              courseId: session.courseId || session.assignmentId,
              courseName: session.courseName || tx("screens.common.coursNonDefini"),
              courseCode: session.courseCode || "",
              hoursValidated: duration,
              hourlyRate,
              amount: duration * hourlyRate,
              date: session.date,
            };
          });
      }
    }

    const totalHourlyAmount = validatedHours.reduce((sum, hour) => sum + toNumber(hour.amount), 0);
    const salaryAmount = config.configType === "salary" || config.configType === "mixed"
      ? toNumber(config.monthlySalary)
      : 0;

    return {
      teacherId,
      teacherName: `${teacher.firstName} ${teacher.lastName}`,
      configType: config.configType,
      salaryAmount,
      hourlyDetails: validatedHours,
      totalHourlyAmount,
      bonusAmount: 0,
      deductions: 0,
      totalAmount: salaryAmount + totalHourlyAmount,
    };
  };

  useEffect(() => {
    if (selectedTeacherId !== "ALL" || !selectedPeriodId || teachersToCalculate.length === 0) {
      setAllTeachersPreview([]);
      return;
    }

    let cancelled = false;
    const loadPreview = async () => {
      setLoadingAllTeachersPreview(true);
      try {
        const preview = await Promise.all(
          teachersToCalculate.map((teacher) => buildTeacherPaymentCalculation(teacher.id))
        );

        if (!cancelled) {
          setAllTeachersPreview(preview.filter((item): item is PaymentCalculation => Boolean(item)));
        }
      } finally {
        if (!cancelled) {
          setLoadingAllTeachersPreview(false);
        }
      }
    };

    loadPreview();

    return () => {
      cancelled = true;
    };
  }, [selectedTeacherId, selectedPeriodId, teachersToCalculate]);

  useEffect(() => {
    const checkTeachersWithoutConfigs = async () => {
      if (teachers.length === 0) return;
      
      try {
        console.log('Checking teachers without configs...');
        const res = await fetch('/api/v1/teacher-payment-configs', {
          headers: createApiHeaders(),
        });
        
        console.log('Response status:', res.status, res.statusText);
        
        if (res.ok) {
          const data = await res.json();
          console.log('Configs data:', data);
          const teachersWithConfigs = new Set(data.data.map((c: any) => c.teacherId));
          const withoutConfigs = teachers.filter(t => !teachersWithConfigs.has(t.id)).map(t => t.id);
          setTeachersWithoutConfigs(withoutConfigs);
          console.log('Teachers without configs:', withoutConfigs);
        } else {
          const errorText = await res.text();
          console.warn('Failed to fetch teacher payment configs:', res.status, res.statusText, errorText);
        }
      } catch (e) {
        console.warn('Could not check teachers without configs:', e);
        // Don't crash the component if this fails
      }
    };

    checkTeachersWithoutConfigs();
  }, [teachers]);

  // Check for existing payments when period changes
  useEffect(() => {
    const checkExistingPayments = async () => {
      if (!selectedPeriodId || teachers.length === 0) return;
      
      try {
        console.log('Checking existing payments for period:', selectedPeriodId);
        const res = await fetch(`/api/v1/teacher-payments?periodId=${selectedPeriodId}`, {
          headers: createApiHeaders(),
        });
        
        if (res.ok) {
          const data = await res.json();
          console.log('Existing payments data:', data);
          console.log('Number of payments returned:', data.data?.length || 0);
          const teachersWithPayments = new Set<string>((data.data || []).map((p: any) => p.teacherId).filter(Boolean));
          const uniqueTeachers = Array.from(teachersWithPayments);
          console.log('Unique teachers with payments:', uniqueTeachers);
          console.log('Count:', uniqueTeachers.length);
          setTeachersWithExistingPayments(uniqueTeachers);
        } else {
          const errorText = await res.text();
          console.warn('Failed to fetch existing payments:', res.status, res.statusText, errorText);
          setTeachersWithExistingPayments([]);
        }
      } catch (e) {
        console.warn('Could not check existing payments:', e);
        setTeachersWithExistingPayments([]);
      }
    };

    checkExistingPayments();
  }, [selectedPeriodId, teachers]);

  const loadTeacherPaymentCalculation = async () => {
    if (!selectedTeacherId || selectedTeacherId === "ALL" || !selectedPeriodId) return;

    setCalculating(true);
    try {
      // Get selected period dates
      const selectedPeriod = periods.find(p => p.id === selectedPeriodId);
      if (!selectedPeriod) {
        toast({ title: tx("screens.common.erreur"), description: tx("screens.payments.calculate.page.periodeNonTrouvee"), variant: "destructive" });
        return;
      }

      // Keep range consistent when a period label (e.g. "Avril 2026")
      // does not match stored boundaries.
      const { fromDate, toDate } = normalizePeriodDates(selectedPeriod);

      // Get teacher payment config first (needed for hourly rate)
      console.log('Fetching payment config for teacher:', selectedTeacherId);
      const configRes = await fetch(`/api/v1/teacher-payment-configs/teacher/${selectedTeacherId}/current?date=${toDate}`, {
        headers: createApiHeaders(),
      });
      console.log('Config response status:', configRes.status, configRes.statusText);

      // Check if config response is successful (required for payment calculation)
      if (!configRes.ok) {
        toast({ title: tx("screens.common.erreur"), description: tx("screens.payments.calculate.page.impossibleDeChargerLaConfigurationDe"), variant: "destructive" });
        return;
      }

      const configData = await configRes.json();
      const config = configData.data;
      const teacher = teachers.find(t => t.id === selectedTeacherId);

      if (!teacher) {
        toast({ title: tx("screens.common.erreur"), description: tx("screens.payments.calculate.page.enseignantNonTrouve"), variant: "destructive" });
        return;
      }

      if (!config) {
        // Teacher exists but has no payment config
          setPaymentCalculation({
            teacherId: selectedTeacherId,
            teacherName: `${teacher.firstName} ${teacher.lastName}`,
            configType: 'salary' as const, // Default to salary
            salaryAmount: 0,
            hourlyDetails: [],
            totalHourlyAmount: 0,
            bonusAmount: 0,
            deductions: 0,
            totalAmount: 0,
          });
        
        toast({ 
          title: tx("screens.payments.calculate.page.configurationManquante"), 
          description: tx("screens.payments.calculate.page.nAPasDeConfigurationDe", { firstName: teacher.firstName, lastName: teacher.lastName }),
          variant: "destructive",
          duration: 8000
        });
        return;
      }

      // APERÇU PAR LE MOTEUR — plus de calcul parallèle ici.
      //
      // Cet écran recalculait les heures dans le navigateur à partir de la
      // seule chaîne académique (/api/teacher/attendance). Un enseignant du
      // Module Professionnel y ressortait donc à 0, alors que le calcul en lot
      // lui trouvait ses heures : deux calculs pour un même enseignant, deux
      // résultats. On interroge désormais le MÊME moteur que la validation, en
      // mode aperçu — il collecte les deux origines et résout les tarifs
      // exactement comme il le fera à l'enregistrement.
      const previewRes = await fetch("/api/v1/teacher-payments/calculate", {
        method: "POST",
        headers: createApiHeaders(),
        body: JSON.stringify({
          periodId: selectedPeriodId,
          teacherIds: [selectedTeacherId],
          scope: calculationScope,
          dryRun: true,
        }),
      });

      if (!previewRes.ok) {
        const err = await previewRes.json().catch(() => ({}));
        toast({
          title: tx("screens.payments.calculate.page.calculImpossible"),
          description: err.message || tx("screens.payments.calculate.page.leMoteurNAPasPu"),
          variant: "destructive",
        });
        return;
      }

      const preview: CalcResponse = await previewRes.json();
      const ligne = (preview.data?.results || []).find(
        (r) => r.teacherId === selectedTeacherId
      );

      if (!ligne || ligne.status !== "preview") {
        // Le moteur a écarté cet enseignant : afficher SON motif plutôt qu'un
        // zéro muet, qui ne dit pas s'il manque une config, des heures ou un tarif.
        setPaymentCalculation({
          teacherId: selectedTeacherId,
          teacherName: `${teacher.firstName} ${teacher.lastName}`,
          configType: config.configType,
          salaryAmount: 0,
          hourlyDetails: [],
          totalHourlyAmount: 0,
          bonusAmount: 0,
          deductions: 0,
          totalAmount: 0,
        });
        toast({
          title: tx("screens.payments.calculate.page.aucunMontantCalcule"),
          description:
            ligne?.message ||
            (ligne?.skipReason ? SKIP_REASON_LABELS[ligne.skipReason] : undefined) ||
            tx("screens.payments.calculate.page.aucuneHeureValideePourCetEnseignant"),
          variant: "destructive",
          duration: 8000,
        });
        return;
      }

      // Le détail du moteur alimente directement l'aperçu.
      const details: any[] = (ligne as any).hourDetails || [];
      const validatedHours: ValidatedHour[] = details.map((d: any, i: number) => ({
        id: d.seanceId || d.attendanceSessionId || `ligne-${i}`,
        teacherId: selectedTeacherId,
        courseId: d.seanceId || d.attendanceSessionId || "",
        courseName: d.intitule || tx("screens.common.seance"),
        courseCode: d.code || "",
        hoursValidated: toNumber(d.hoursCount),
        hourlyRate: toNumber(d.hourlyRate),
        amount: toNumber(d.amount),
        date: d.sessionDate || undefined,
      }));
      const totalHourlyAmount = validatedHours.reduce((sum, h) => sum + (h.amount || 0), 0);

      // Part salariale = ce que le montant de base ne doit pas aux heures.
      // Vaut 0 en configuration horaire, le salaire prorata en salarié et mixte.
      const salaryAmount = Math.max(
        0,
        toNumber(ligne.baseAmount) + toNumber(ligne.overtimeAmount) - totalHourlyAmount
      );

      setPaymentCalculation({
        teacherId: selectedTeacherId,
        teacherName: ligne.teacherName || `${teacher.firstName} ${teacher.lastName}`,
        configType: (ligne.paymentType as any) || config.configType,
        salaryAmount,
        hourlyDetails: validatedHours,
        totalHourlyAmount,
        bonusAmount: 0,
        deductions: 0,
        totalAmount: salaryAmount + totalHourlyAmount,
      });
    } catch (e) {
      console.error('Error loading payment calculation:', e);
      toast({ title: tx("screens.common.erreur"), description: tx("screens.common.erreurDeConnexion"), variant: "destructive" });
    } finally {
      setCalculating(false);
    }
  };

  const handleCalculate = async () => {
    if (!selectedPeriodId) {
      toast({ title: tx("screens.common.selectionRequise"), description: tx("screens.payments.calculate.page.veuillezChoisirUnePeriode"), variant: "destructive" });
      return;
    }
    
    if (teachersToCalculate.length === 0) {
      toast({ title: tx("screens.common.aucunEnseignantDisponible"), description: tx("screens.payments.calculate.page.tousLesEnseignantsOntDejaDes"), variant: "destructive" });
      return;
    }
    
    setCalculating(true);
    setResult(null);
    try {
      console.log('Starting calculation for period:', selectedPeriodId);
      console.log('Teachers to calculate:', teachersToCalculate.map(t => ({ id: t.id, name: `${t.firstName} ${t.lastName}` })));
      
      const res = await fetch("/api/v1/teacher-payments/calculate", {
        method: "POST",
        headers: createApiHeaders(),
        body: JSON.stringify({
          periodId: selectedPeriodId,
          teacherIds: teachersToCalculate.map(t => t.id),
          recalculate: recalculateExisting,
          scope: calculationScope,
        }),
      });

      console.log('Response status:', res.status, res.statusText);

      if (res.ok) {
        const data: CalcResponse = await res.json();
        console.log('Calculation result:', data);
        setResult(data.data);
        
        if (data.data.calculated === 0 && data.data.skipped === 0 && data.data.errors === 0) {
          toast({ 
            title: tx("screens.payments.calculate.page.aucunCalculEffectue"), 
            description: tx("screens.payments.calculate.page.aucunPaiementNAPuEtre"), 
            variant: "destructive",
            duration: 8000
          });
        } else {
          toast({ 
            title: tx("screens.payments.calculate.page.calculTermine"), 
            description: tx("screens.payments.calculate.page.calculeSIgnoreSErreurS", { calculated: data.data.calculated, skipped: data.data.skipped, errors: data.data.errors }) 
          });
        }
      } else {
        const errorText = await res.text();
        console.error('Calculation error:', res.status, errorText);
        let errorMessage = tx("screens.payments.calculate.page.leCalculAEchoue");
        try {
          const err = JSON.parse(errorText);
          errorMessage = err.message || err.error || errorMessage;
          console.error('Parsed error:', err);
        } catch {
          errorMessage = errorText || errorMessage;
          console.error('Error text (not JSON):', errorText);
        }
        toast({ 
          title: tx("screens.payments.calculate.page.erreurDeCalcul"), 
          description: errorMessage, 
          variant: "destructive",
          duration: 10000
        });
      }
    } catch (e) {
      console.error('Calculation exception:', e);
      const errorMessage = e instanceof Error ? e.message : tx("screens.common.erreurDeConnexion");
      toast({ 
        title: tx("screens.common.erreur"), 
        description: errorMessage, 
        variant: "destructive",
        duration: 8000
      });
    } finally {
      setCalculating(false);
    }
  };

  const updateHourlyRate = (hourId: string, rate: number) => {
    if (!paymentCalculation) return;

    const updatedDetails = paymentCalculation.hourlyDetails.map(hour =>
      hour.id === hourId
        ? { ...hour, hourlyRate: rate, amount: hour.hoursValidated * rate }
        : hour
    );

    const totalHourlyAmount = updatedDetails.reduce((sum, hour) => sum + (hour.amount || 0), 0);

    setPaymentCalculation({
      ...paymentCalculation,
      hourlyDetails: updatedDetails,
      totalHourlyAmount,
      totalAmount: (paymentCalculation.salaryAmount || 0) + totalHourlyAmount,
    });
  };

  const updateAmount = (hourId: string, amount: number) => {
    if (!paymentCalculation) return;

    const updatedDetails = paymentCalculation.hourlyDetails.map(hour =>
      hour.id === hourId
        ? { ...hour, amount, hourlyRate: hour.hoursValidated > 0 ? amount / hour.hoursValidated : 0 }
        : hour
    );

    const totalHourlyAmount = updatedDetails.reduce((sum, hour) => sum + (hour.amount || 0), 0);

    setPaymentCalculation({
      ...paymentCalculation,
      hourlyDetails: updatedDetails,
      totalHourlyAmount,
      totalAmount: (paymentCalculation.salaryAmount || 0) + totalHourlyAmount + paymentCalculation.bonusAmount - paymentCalculation.deductions,
    });
  };

  const updateBonusAmount = (bonusAmount: number) => {
    if (!paymentCalculation) return;

    setPaymentCalculation({
      ...paymentCalculation,
      bonusAmount,
      totalAmount: (paymentCalculation.salaryAmount || 0) + paymentCalculation.totalHourlyAmount + bonusAmount - paymentCalculation.deductions,
    });
  };

  const updateDeductionsAmount = (deductions: number) => {
    if (!paymentCalculation) return;

    setPaymentCalculation({
      ...paymentCalculation,
      deductions,
      totalAmount: (paymentCalculation.salaryAmount || 0) + paymentCalculation.totalHourlyAmount + paymentCalculation.bonusAmount - deductions,
    });
  };

  const updateSalaryAmount = (amount: number) => {
    if (!paymentCalculation) return;

    setPaymentCalculation({
      ...paymentCalculation,
      salaryAmount: amount,
      totalAmount: amount + paymentCalculation.totalHourlyAmount + paymentCalculation.bonusAmount - paymentCalculation.deductions,
    });
  };

  const handleValidatePayment = async () => {
    if (!paymentCalculation || !selectedPeriodId) {
      toast({ title: tx("screens.common.erreur"), description: tx("screens.payments.calculate.page.donneesDePaiementManquantes"), variant: "destructive" });
      return;
    }

    setCalculating(true);
    try {
      // ENREGISTREMENT PAR LE MOTEUR.
      //
      // L'ancien chemin envoyait les montants calculés côté navigateur à
      // POST /teacher-payments, qui crée bien le paiement mais N'ÉCRIT AUCUNE
      // ligne de détail : le bulletin affichait un total que rien ne justifiait.
      // On laisse donc le moteur écrire paiement ET détail, puis on applique
      // par-dessus les seuls ajustements qui se saisissent à la main.
      const res = await fetch("/api/v1/teacher-payments/calculate", {
        method: "POST",
        headers: createApiHeaders(),
        body: JSON.stringify({
          periodId: selectedPeriodId,
          teacherIds: [paymentCalculation.teacherId],
          scope: calculationScope,
          recalculate: true,
        }),
      });

      const calcJson: CalcResponse = res.ok ? await res.json() : ({} as CalcResponse);
      const ligne = (calcJson.data?.results || []).find(
        (r) => r.teacherId === paymentCalculation.teacherId
      );

      if (res.ok && ligne?.status !== "calculated") {
        toast({
          title: tx("screens.payments.calculate.page.paiementNonEnregistre"),
          description:
            ligne?.message ||
            (ligne?.skipReason ? SKIP_REASON_LABELS[ligne.skipReason] : undefined) ||
            tx("screens.payments.calculate.page.leMoteurNAProduitAucun"),
          variant: "destructive",
          duration: 8000,
        });
        return;
      }

      // Primes, retenues et correction éventuelle du montant de base. Le total
      // est recalculé côté serveur à partir de ces composantes.
      const aAjuster =
        paymentCalculation.bonusAmount > 0 ||
        paymentCalculation.deductions > 0 ||
        Math.abs(
          paymentCalculation.salaryAmount +
            paymentCalculation.totalHourlyAmount -
            (toNumber(ligne?.baseAmount) + toNumber(ligne?.overtimeAmount))
        ) > 0.5;

      if (res.ok && ligne?.paymentId && aAjuster) {
        const adjRes = await fetch(
          `/api/v1/teacher-payments/${ligne.paymentId}/adjustments`,
          {
            method: "PATCH",
            headers: createApiHeaders(),
            body: JSON.stringify({
              baseAmount:
                paymentCalculation.salaryAmount +
                paymentCalculation.totalHourlyAmount -
                toNumber(ligne.overtimeAmount),
              bonusAmount: paymentCalculation.bonusAmount,
              deductions: paymentCalculation.deductions,
            }),
          }
        );
        if (!adjRes.ok) {
          const err = await adjRes.json().catch(() => ({}));
          toast({
            title: tx("screens.payments.calculate.page.paiementCreeAjustementsRefuses"),
            description: err.message || tx("screens.payments.calculate.page.primesEtRetenuesNOntPas"),
            variant: "destructive",
            duration: 8000,
          });
        }
      }

      if (res.ok) {
        toast({
          title: tx("screens.payments.calculate.page.paiementValide"),
          description: tx("screens.payments.calculate.page.paiementDeCreePour", { totalAmount: formatFCFA(paymentCalculation.totalAmount), teacherName: paymentCalculation.teacherName }),
          duration: 5000
        });
        setPaymentCalculation(null);
        setSelectedTeacherId("ALL");
        
        // Refresh the existing payments list to hide this teacher
        const refreshRes = await fetch(`/api/v1/teacher-payments?periodId=${selectedPeriodId}`, {
          headers: createApiHeaders(),
        });
        
        if (refreshRes.ok) {
          const refreshData = await refreshRes.json();
          const teachersWithPayments = new Set<string>((refreshData.data || []).map((p: any) => p.teacherId).filter(Boolean));
          setTeachersWithExistingPayments(Array.from(teachersWithPayments));
        }
      } else {
        const err = await res.json().catch(() => ({}));
        toast({ title: tx("screens.common.erreur"), description: err.message || tx("screens.payments.calculate.page.impossibleDeCreerLePaiement"), variant: "destructive" });
      }
    } catch (e) {
      toast({ title: tx("screens.common.erreur"), description: tx("screens.common.erreurDeConnexion"), variant: "destructive" });
    } finally {
      setCalculating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (periods.length === 0) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="mb-4 text-gray-700">{tx("screens.payments.calculate.page.aucunePeriodeDePaiementTrouvee")}</p>
          <Button asChild>
            <Link href="/payments/periods">{tx("screens.payments.calculate.page.creerUnePeriode")}</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId);
  const allTeachersPreviewTotals = allTeachersPreview.reduce(
    (totals, calculation) => {
      const hours = calculation.hourlyDetails.reduce((sum, hour) => sum + toNumber(hour.hoursValidated), 0);

      return {
        hours: totals.hours + hours,
        salaryAmount: totals.salaryAmount + toNumber(calculation.salaryAmount),
        totalHourlyAmount: totals.totalHourlyAmount + toNumber(calculation.totalHourlyAmount),
        bonusAmount: totals.bonusAmount + toNumber(calculation.bonusAmount),
        deductions: totals.deductions + toNumber(calculation.deductions),
        totalAmount: totals.totalAmount + toNumber(calculation.totalAmount),
      };
    },
    {
      hours: 0,
      salaryAmount: 0,
      totalHourlyAmount: 0,
      bonusAmount: 0,
      deductions: 0,
      totalAmount: 0,
    }
  );
  const batchRows = (result?.results || []).map((row) => {
    const teacher = row.teacherId ? teachers.find((t) => t.id === row.teacherId) : undefined;
    const teacherName = row.teacherName && row.teacherName !== "Unknown"
      ? row.teacherName
      : row.teacherId && teacherNameById[row.teacherId]
        ? teacherNameById[row.teacherId]
        : teacher
          ? `${teacher.firstName || ""} ${teacher.lastName || ""}`.trim()
          : row.teacherId || "Enseignant inconnu";

    return {
      ...row,
      teacherName,
      regularHours: toNumber(row.regularHours),
      overtimeHours: toNumber(row.overtimeHours),
      totalHours: toNumber(row.totalHours),
      baseAmount: toNumber(row.baseAmount),
      overtimeAmount: toNumber(row.overtimeAmount),
      bonusAmount: toNumber(row.bonusAmount),
      deductions: toNumber(row.deductions),
      totalAmount: toNumber(row.totalAmount),
    };
  });
  const batchTotals = batchRows.reduce(
    (totals, row) => ({
      regularHours: totals.regularHours + row.regularHours,
      overtimeHours: totals.overtimeHours + row.overtimeHours,
      totalHours: totals.totalHours + row.totalHours,
      baseAmount: totals.baseAmount + row.baseAmount,
      overtimeAmount: totals.overtimeAmount + row.overtimeAmount,
      bonusAmount: totals.bonusAmount + row.bonusAmount,
      deductions: totals.deductions + row.deductions,
      totalAmount: totals.totalAmount + row.totalAmount,
    }),
    {
      regularHours: 0,
      overtimeHours: 0,
      totalHours: 0,
      baseAmount: 0,
      overtimeAmount: 0,
      bonusAmount: 0,
      deductions: 0,
      totalAmount: 0,
    }
  );

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Calculator className="w-6 h-6" /> {tx("screens.payments.calculate.page.calculDesPaiements")}
          </h1>
          <p className="text-gray-600 whitespace-nowrap text-sm md:text-base">{tx("screens.payments.calculate.page.selectionnezUnePeriodeEtUnEnseignant")}</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline" 
            onClick={async () => {
              if (selectedPeriodId) {
                const refreshRes = await fetch(`/api/v1/teacher-payments?periodId=${selectedPeriodId}`, {
                  headers: createApiHeaders(),
                });
                
                if (refreshRes.ok) {
                  const refreshData = await refreshRes.json();
                  const teachersWithPayments = new Set<string>((refreshData.data || []).map((p: any) => p.teacherId).filter(Boolean));
                  setTeachersWithExistingPayments(Array.from(teachersWithPayments));
                  toast({ title: tx("screens.payments.calculate.page.listeMiseAJour"), description: tx("screens.payments.calculate.page.listeDesEnseignantsMiseAJour") });
                }
              }
            }}
          >
            <RefreshCcw className="w-4 h-4 mr-2" /> {tx("screens.payments.calculate.page.mettreAJourLaListe")}
          </Button>
          <Button variant="outline" onClick={() => location.reload()}>
            <RefreshCcw className="w-4 h-4 mr-2" /> {tx("screens.payments.calculate.page.rafraichirTout")}
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.common.parametres")}</CardTitle>
          <CardDescription>{tx("screens.payments.calculate.page.choisissezLaPeriodeEtLEnseignant")}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          
          {/* Summary of teacher status for the selected period */}
          {teachers.length > 0 && selectedPeriodId && (
            <div className="p-4 bg-gray-50 border rounded-lg">
              <h3 className="font-medium text-gray-900 mb-3">{tx("screens.payments.calculate.page.resumePourLaPeriodeSelectionnee")}</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div className="text-center">
                  <div className="text-2xl font-bold text-gray-900">{teachers.length}</div>
                  <div className="text-gray-600">{tx("screens.common.totalEnseignants")}</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-green-600">{availableTeachers.length}</div>
                  <div className="text-gray-600">{tx("screens.payments.calculate.page.disponibles")}</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-blue-600">{teachersWithExistingPayments.length}</div>
                  <div className="text-gray-600">{tx("screens.payments.calculate.page.dejaPayes")}</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-yellow-600">{teachersWithoutConfigs.length}</div>
                  <div className="text-gray-600">{tx("screens.payments.calculate.page.sansConfig")}</div>
                </div>
              </div>
            </div>
          )}

          {/* Help message for teachers without payment configs and existing payments */}
          {teachers.length > 0 && (
            <div className="space-y-3">
              {/* Teachers without configs */}
              {teachersWithoutConfigs.length > 0 && (
                <div className="p-3 border rounded-lg bg-yellow-50 border-yellow-200">
                  <p className="text-sm text-yellow-700">
                    ⚠️ <strong>{tx("screens.payments.calculate.page.attention")}</strong> {txn("screens.payments.calculate.page.enseignantSNOntPasDe", { teachersWithoutConfigsLength: teachersWithoutConfigs.length })} 
                    <Link href="/payments/teacher-configs" className="underline ml-1 hover:text-yellow-900">
                      {tx("screens.payments.calculate.page.configurerMaintenant")}
                    </Link>
                  </p>
                </div>
              )}
              
              {/* Teachers with existing payments */}
              {teachersWithExistingPayments.length > 0 && (
                <div className="p-3 border rounded-lg bg-blue-50 border-blue-200">
                  <p className="text-sm text-blue-700">
                    ℹ️ <strong>{tx("screens.payments.calculate.page.information")}</strong> {txn("screens.payments.calculate.page.enseignantSOntDejaDesPaiements", { teachersWithExistingPaymentsLength: teachersWithExistingPayments.length })}
                  </p>
                </div>
              )}
              
              {/* All teachers ready */}
              {teachersWithoutConfigs.length === 0 && teachersWithExistingPayments.length === 0 && (
                <div className="p-3 border rounded-lg bg-green-50 border-green-200">
                  <p className="text-sm text-green-700">
                    ✅ <strong>{tx("screens.payments.calculate.page.parfait")}</strong> {tx("screens.payments.calculate.page.tousLesEnseignantsSontPretsPour")}
                  </p>
                </div>
              )}
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <Label>{tx("screens.common.periode")}</Label>
              <div className="mt-2">
                <Select value={selectedPeriodId} onValueChange={setSelectedPeriodId}>
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.payments.calculate.page.selectionnerUnePeriode")} />
                  </SelectTrigger>
                  <SelectContent>
                    {periods.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                        <span className="ml-2"><Badge className={statusColors[p.status]}>{p.status}</Badge></span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedPeriod && (
                <p className="text-sm text-gray-500 mt-1">
                  {txn("screens.payments.calculate.page.periodeDuAu", { value: new Date(selectedPeriod.periodStart).toLocaleDateString(), value2: new Date(selectedPeriod.periodEnd).toLocaleDateString() })}
                </p>
              )}
            </div>

            <div>
              <Label>{tx("screens.common.enseignant")}</Label>
              <div className="mt-2">
                <Select value={selectedTeacherId} onValueChange={setSelectedTeacherId}>
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnEnseignant")} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL">{tx("screens.common.tousLesEnseignants")}</SelectItem>
                    {availableTeachers.map((t) => (
                      <SelectItem key={t.id} value={t.id}>
                        {t.firstName} {t.lastName} ({t.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                {tx("screens.payments.calculate.page.selectionnezUnEnseignantPourVoirLe")}
              </p>
            </div>

            {/* Périmètre des heures collectées — feature 031. Un enseignant
                intervenant dans les deux modules reçoit un seul bulletin
                cumulant les deux origines, d'où « Tous » par défaut. */}
            <div>
              <Label className="text-sm font-medium">{tx("screens.payments.calculate.page.perimetreDesHeures")}</Label>
              <Select
                value={calculationScope}
                onValueChange={(v) => setCalculationScope(v as "all" | "academique" | "professionnel")}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{tx("screens.payments.calculate.page.tousLesModules")}</SelectItem>
                  <SelectItem value="academique">{tx("screens.payments.calculate.page.academiqueUniquement")}</SelectItem>
                  <SelectItem value="professionnel">{tx("screens.payments.calculate.page.professionnelUniquement")}</SelectItem>
                </SelectContent>
              </Select>
              <p className="text-sm text-gray-500 mt-1">
                {calculationScope === "all"
                  ? tx("screens.payments.calculate.page.heuresAcademiquesEtProfessionnellesCumuleesS")
                  : calculationScope === "academique"
                    ? tx("screens.payments.calculate.page.seancesDePresenceEnseignantUniquement")
                    : tx("screens.payments.calculate.page.seancesDEcueValideesUniquement")}
              </p>
            </div>
          </div>

          {selectedTeacherId === "ALL" && (
            <div className="space-y-3">
              {teachersWithExistingPayments.length > 0 && (
                <div className="flex items-center space-x-2 p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                  <Checkbox
                    id="recalculate-existing"
                    checked={recalculateExisting}
                    onCheckedChange={(checked) => setRecalculateExisting(checked === true)}
                  />
                  <Label htmlFor="recalculate-existing" className="text-sm text-yellow-800 dark:text-yellow-200 cursor-pointer">
                    {txn("screens.payments.calculate.page.recalculerLesPaiementsExistantsEnseignantS", { teachersWithExistingPaymentsLength: teachersWithExistingPayments.length })}
                  </Label>
                </div>
              )}
              <div className="flex justify-between items-center">
                <p className="text-sm text-gray-600">
                  {txn("screens.payments.calculate.page.enseignantSInclusDansLeCalcul", { teachersToCalculateLength: teachersToCalculate.length })}
                </p>
                <Button onClick={handleCalculate} disabled={calculating || teachersToCalculate.length === 0}>
                  {calculating ? (
                    <span className="flex items-center"><span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></span>{tx("screens.common.calculEnCours")}</span>
                  ) : (
                    <span className="flex items-center"><Calculator className="w-4 h-4 mr-2" />{txn("screens.payments.calculate.page.calculerEnseignantS", { teachersToCalculateLength: teachersToCalculate.length })}</span>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {selectedTeacherId === "ALL" && (
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.payments.calculate.page.apercuTousLesEnseignants")}</CardTitle>
            <CardDescription>{tx("screens.payments.calculate.page.detailsDesHeuresValideesSalairesBonus")}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto rounded-lg border border-border/70">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border/70 bg-muted/30">
                    <th className="py-3 px-3">{tx("screens.common.enseignant")}</th>
                    <th className="py-3 px-3">{tx("screens.common.type2")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.heuresValidees")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.payments.calculate.page.salaireBase")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.heures")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.bonus")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.deductions")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.total")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loadingAllTeachersPreview && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-muted-foreground">
                        {tx("screens.payments.calculate.page.chargementDesDetailsDeRemuneration")}
                      </td>
                    </tr>
                  )}

                  {!loadingAllTeachersPreview && allTeachersPreview.map((calculation) => {
                    const hours = calculation.hourlyDetails.reduce((sum, hour) => sum + toNumber(hour.hoursValidated), 0);

                    return (
                      <tr key={calculation.teacherId} className="border-b border-border/60">
                        <td className="py-3 px-3 font-medium text-foreground">{calculation.teacherName}</td>
                        <td className="py-3 px-3">{formatPaymentType(calculation.configType)}</td>
                        <td className="py-3 px-3 text-right font-mono">{hours.toFixed(2)}h</td>
                        <td className="py-3 px-3 text-right font-mono">{formatFCFA(toNumber(calculation.salaryAmount))}</td>
                        <td className="py-3 px-3 text-right font-mono">{formatFCFA(calculation.totalHourlyAmount)}</td>
                        <td className="py-3 px-3 text-right font-mono">{formatFCFA(calculation.bonusAmount)}</td>
                        <td className="py-3 px-3 text-right font-mono">{formatFCFA(calculation.deductions)}</td>
                        <td className="py-3 px-3 text-right font-mono font-semibold">{formatFCFA(calculation.totalAmount)}</td>
                      </tr>
                    );
                  })}

                  {!loadingAllTeachersPreview && allTeachersPreview.length === 0 && (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-muted-foreground">
                        {tx("screens.payments.calculate.page.aucunDetailDisponiblePourLesEnseignants")}
                      </td>
                    </tr>
                  )}
                </tbody>
                {!loadingAllTeachersPreview && allTeachersPreview.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-border bg-muted/40 font-semibold">
                      <td className="py-3 px-3" colSpan={2}>{tx("screens.payments.calculate.page.totaux")}</td>
                      <td className="py-3 px-3 text-right font-mono">{allTeachersPreviewTotals.hours.toFixed(2)}h</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(allTeachersPreviewTotals.salaryAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(allTeachersPreviewTotals.totalHourlyAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(allTeachersPreviewTotals.bonusAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(allTeachersPreviewTotals.deductions)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(allTeachersPreviewTotals.totalAmount)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Individual Teacher Payment Calculation */}
      {paymentCalculation && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5" />
              {txn("screens.payments.calculate.page.calculDePaiement", { teacherName: paymentCalculation.teacherName })}
            </CardTitle>
            <CardDescription>
              {tx("screens.common.type")} {paymentCalculation.configType === 'salary' ? tx("screens.common.salarie") : paymentCalculation.configType === 'hourly' ? tx("screens.common.horaire") : tx("screens.common.mixte")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            
            {/* Show warning if teacher has no payment config */}
            {paymentCalculation.totalAmount === 0 && paymentCalculation.configType === 'salary' && (
              <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Settings className="w-5 h-5 text-yellow-600" />
                  <Label className="text-lg font-medium text-yellow-800">{tx("screens.payments.calculate.page.configurationDePaiementRequise")}</Label>
                </div>
                <p className="text-sm text-yellow-700 mb-3">
                  {tx("screens.payments.calculate.page.cetEnseignantNAPasDe")}
                </p>
                <Button asChild variant="outline" size="sm">
                  <Link href="/payments/teacher-configs">
                    <Settings className="w-4 h-4 mr-2" />
                    {tx("screens.payments.calculate.page.configurerLePaiement")}
                  </Link>
                </Button>
              </div>
            )}
            {/* Salary Section */}
            {(paymentCalculation.configType === 'salary' || paymentCalculation.configType === 'mixed') && (
              <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <Label className="text-lg font-medium text-gray-900">{tx("screens.common.salaireMensuel")}</Label>
                  <Badge variant="secondary">{tx("screens.common.salarie")}</Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={paymentCalculation.salaryAmount || 0}
                    onChange={(e) => updateSalaryAmount(parseFloat(e.target.value) || 0)}
                    className="w-40 text-right"
                  />
                  <span className="text-sm text-gray-600">FCFA</span>
                </div>
              </div>
            )}

            {/* Hourly Details Section - Show for hourly and mixed config types */}
            {(paymentCalculation.configType === 'hourly' || paymentCalculation.configType === 'mixed') && (
              paymentCalculation.hourlyDetails.length > 0 ? (
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <Clock className="w-5 h-5" />
                    <Label className="text-lg font-medium">{tx("screens.common.heuresValidees2")}</Label>
                    <Badge variant="outline">{txn("screens.payments.calculate.page.seanceS", { hourlyDetailsLength: paymentCalculation.hourlyDetails.length })}</Badge>
                  </div>

                  <div className="overflow-auto rounded-lg border border-border/70 bg-card/40">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-muted-foreground border-b border-border/70 bg-muted/30">
                          <th className="py-2 pr-3">{tx("screens.common.cours")}</th>
                          <th className="py-2 pr-3">{tx("screens.common.date")}</th>
                          <th className="py-2 pr-3">{tx("screens.common.heures")}</th>
                          <th className="py-2 pr-3">{tx("screens.payments.calculate.page.tauxHoraire")}</th>
                          <th className="py-2 pr-3">{tx("screens.common.montant")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paymentCalculation.hourlyDetails.map((hour) => (
                          <tr key={hour.id} className="border-b border-border/60">
                            <td className="py-2 pr-3">
                              <div>
                                <div className="font-medium text-foreground">{hour.courseName}</div>
                                <div className="text-muted-foreground text-xs">{hour.courseCode}</div>
                              </div>
                            </td>
                            <td className="py-2 pr-3 text-muted-foreground">
                              {hour.date ? new Date(hour.date).toLocaleDateString(formatLocale()) : '-'}
                            </td>
                            <td className="py-2 pr-3 text-foreground font-medium">{hour.hoursValidated}h</td>
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  step="1"
                                  min="0"
                                  value={hour.hourlyRate || 0}
                                  onChange={(e) => updateHourlyRate(hour.id, parseFloat(e.target.value) || 0)}
                                  className="w-24 h-8 text-right bg-background/80"
                                />
                                <span className="text-xs text-muted-foreground">{tx("screens.payments.calculate.page.fcfaH")}</span>
                              </div>
                            </td>
                            <td className="py-2 pr-3">
                              <div className="flex items-center gap-1">
                                <Input
                                  type="number"
                                  step="1"
                                  min="0"
                                  value={hour.amount || 0}
                                  onChange={(e) => updateAmount(hour.id, parseFloat(e.target.value) || 0)}
                                  className="w-28 h-8 text-right bg-background/80"
                                />
                                <span className="text-xs text-muted-foreground">FCFA</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                // Show message for teachers with no hourly details
                <div className="p-4 bg-gray-50 rounded-lg">
                  <div className="flex items-center gap-2 mb-2">
                    <Clock className="w-5 h-5 text-gray-400" />
                    <Label className="text-lg font-medium text-gray-600">{tx("screens.payments.calculate.page.aucuneHeureValidee")}</Label>
                  </div>
                  <p className="text-sm text-gray-500">
                    {tx("screens.payments.calculate.page.aucuneHeureDeCoursNA")}
                  </p>
                </div>
              )
            )}

            {/* Bonus and Deductions Input */}
            <div className="pt-4 border-t border-border/70">
              <h4 className="text-lg font-semibold text-white mb-3">{tx("screens.payments.calculate.page.ajustementsFinaux")}</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div className="p-4 rounded-lg border border-purple-500/25 bg-purple-500/10">
                  <Label className="text-sm font-medium text-purple-300 mb-2 block">{tx("screens.common.bonus")}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      value={paymentCalculation.bonusAmount}
                      onChange={(e) => updateBonusAmount(parseFloat(e.target.value) || 0)}
                      className="w-32 text-right bg-background/80"
                      placeholder="0"
                    />
                    <span className="text-sm text-muted-foreground">FCFA</span>
                  </div>
                  <p className="text-xs text-purple-200/90 mt-1">{tx("screens.payments.calculate.page.montantBonusAAjouter")}</p>
                </div>
                
                <div className="p-4 rounded-lg border border-red-500/25 bg-red-500/10">
                  <Label className="text-sm font-medium text-red-300 mb-2 block">{tx("screens.common.deductions")}</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      step="1"
                      min="0"
                      value={paymentCalculation.deductions}
                      onChange={(e) => updateDeductionsAmount(parseFloat(e.target.value) || 0)}
                      className="w-32 text-right bg-background/80"
                      placeholder="0"
                    />
                    <span className="text-sm text-muted-foreground">FCFA</span>
                  </div>
                  <p className="text-xs text-red-200/90 mt-1">{tx("screens.payments.calculate.page.montantADeduire")}</p>
                </div>
              </div>
            </div>

            {/* Total and Validation */}
            <div className="pt-4 border-t border-border/70">
              <div className="flex items-center justify-between mb-4">
                <div className="space-y-1">
                  {paymentCalculation.salaryAmount && (
                    <div className="text-sm text-muted-foreground">
                      {txn("screens.payments.calculate.page.salaire", { salaryAmount: formatFCFA(paymentCalculation.salaryAmount) })}
                    </div>
                  )}
                  {paymentCalculation.totalHourlyAmount > 0 && (
                    <div className="text-sm text-muted-foreground">
                      {txn("screens.payments.calculate.page.heures", { totalHourlyAmount: formatFCFA(paymentCalculation.totalHourlyAmount) })}
                    </div>
                  )}
                  {paymentCalculation.bonusAmount > 0 && (
                    <div className="text-sm text-purple-300">
                      {txn("screens.payments.calculate.page.bonus", { bonusAmount: formatFCFA(paymentCalculation.bonusAmount) })}
                    </div>
                  )}
                  {paymentCalculation.deductions > 0 && (
                    <div className="text-sm text-red-300">
                      {txn("screens.payments.calculate.page.deductions", { deductions: formatFCFA(paymentCalculation.deductions) })}
                    </div>
                  )}
                  <div className="text-2xl font-bold text-foreground">
                    {txn("screens.payments.calculate.page.total", { totalAmount: formatFCFA(paymentCalculation.totalAmount) })}
                  </div>
                </div>
                <Button onClick={handleValidatePayment} disabled={calculating}>
                  {calculating ? (
                    <span className="flex items-center">
                      <span className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></span>
                      {tx("screens.common.validation2")}
                    </span>
                  ) : (
                    <span className="flex items-center">
                      <DollarSign className="w-4 h-4 mr-2" />
                      {tx("screens.payments.calculate.page.validerLePaiement")}
                    </span>
                  )}
                </Button>
              </div>
            </div>

            {/* Detailed Payment Breakdown */}
            <div className="pt-4 border-t">
              <div className="mb-4">
                <h4 className="text-lg font-semibold text-white mb-3">{tx("screens.common.detailsDuPaiement")}</h4>
                
                {/* Payment Summary Card */}
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                    <div>
                      <div className="font-medium text-gray-700">{tx("screens.common.montantDeBase")}</div>
                      <div className="text-lg font-bold text-green-700">
                        {formatFCFA(paymentCalculation.salaryAmount || 0)}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-700">{tx("screens.common.heuresSupplementaires")}</div>
                      <div className="text-lg font-bold text-blue-700">
                        {formatFCFA(paymentCalculation.totalHourlyAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-700">{tx("screens.common.bonus")}</div>
                      <div className="text-lg font-bold text-purple-700">
                        {formatFCFA(paymentCalculation.bonusAmount)}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-700">{tx("screens.common.deductions")}</div>
                      <div className="text-lg font-bold text-red-700">
                        {formatFCFA(paymentCalculation.deductions)}
                      </div>
                    </div>
                    <div>
                      <div className="font-medium text-gray-700">{tx("screens.payments.calculate.page.totalNetAPayer")}</div>
                      <div className="text-xl font-bold text-green-800">
                        {formatFCFA(paymentCalculation.totalAmount)}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Detailed Payment Table */}
                <div className="overflow-auto">
                  <table className="w-full text-sm border border-gray-200 rounded-lg">
                    <thead>
                      <tr className="bg-gray-50 text-left text-gray-700">
                        <th className="py-3 px-4 border-b">{tx("screens.common.periode")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.type2")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.base")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.payments.calculate.page.hSup")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.bonus")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.deductions")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.total")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.common.statut")}</th>
                        <th className="py-3 px-4 border-b">{tx("screens.payments.calculate.page.dateCalcul")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="border-b">
                        <td className="py-3 px-4 font-medium">
                          {selectedPeriod ? selectedPeriod.name : tx("screens.payments.calculate.page.periodeSelectionnee")}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={
                            paymentCalculation.configType === 'salary' ? 'secondary' :
                            paymentCalculation.configType === 'hourly' ? 'outline' : 'default'
                          }>
                            {paymentCalculation.configType === 'salary' ? tx("screens.payments.calculate.page.salary") :
                             paymentCalculation.configType === 'hourly' ? tx("screens.payments.calculate.page.hourly") : tx("screens.payments.calculate.page.mixed")}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {formatFCFA(paymentCalculation.salaryAmount || 0)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {formatFCFA(paymentCalculation.totalHourlyAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {formatFCFA(paymentCalculation.bonusAmount)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          {formatFCFA(paymentCalculation.deductions)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-lg">
                          {formatFCFA(paymentCalculation.totalAmount)}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
                            {tx("screens.common.calcule")}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-gray-600">
                          {new Date().toLocaleDateString(formatLocale())}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Additional Payment Information */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h5 className="font-medium text-gray-900 mb-2">{tx("screens.payments.calculate.page.informationsDeLEnseignant")}</h5>
                    <div className="space-y-1 text-sm text-gray-600">
                      <div><span className="font-medium">{tx("screens.common.nom3")}</span> {paymentCalculation.teacherName}</div>
                      <div><span className="font-medium">{tx("screens.payments.calculate.page.typeDeContrat")}</span> {
                        paymentCalculation.configType === 'salary' ? tx("screens.common.salarie") :
                        paymentCalculation.configType === 'hourly' ? tx("screens.common.horaire") : tx("screens.common.mixte")
                      }</div>
                      <div><span className="font-medium">{tx("screens.common.periode3")}</span> {selectedPeriod ? selectedPeriod.name : tx("screens.common.nonDefinie")}</div>
                    </div>
                  </div>
                  
                  <div className="bg-gray-50 rounded-lg p-4">
                    <h5 className="font-medium text-gray-900 mb-2">{tx("screens.payments.calculate.page.detailsDuCalcul")}</h5>
                    <div className="space-y-1 text-sm text-gray-600">
                      <div><span className="font-medium">{tx("screens.payments.calculate.page.salaireDeBase")}</span> {formatFCFA(paymentCalculation.salaryAmount || 0)}</div>
                      <div><span className="font-medium">{tx("screens.payments.calculate.page.heuresValidees")}</span> {txn("screens.payments.calculate.page.cours", { hourlyDetailsLength: paymentCalculation.hourlyDetails.length })}</div>
                      <div><span className="font-medium">{tx("screens.payments.calculate.page.tauxHoraireMoyen")}</span> {
                        paymentCalculation.hourlyDetails.length > 0 
                          ? formatFCFA(paymentCalculation.hourlyDetails.reduce((sum, h) => sum + (h.hourlyRate || 0), 0) / paymentCalculation.hourlyDetails.length)
                          : 'N/A'
                      }</div>
                    </div>
                  </div>
                </div>

                {/* Payment Summary for Payslip */}
                <div className="mt-4 bg-white border border-gray-300 rounded-lg p-6">
                  <div className="text-center mb-4">
                    <h3 className="text-xl font-bold text-gray-900">{tx("screens.common.imhotepAcademyBulletinDePaie")}</h3>
                    <p className="text-sm text-gray-600">{txn("screens.payments.calculate.page.genereLe", { value: new Date().toLocaleDateString(formatLocale()) })}</p>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-4">
                    <div>
                      <p className="text-sm text-gray-600"><span className="font-medium">{tx("screens.common.enseignant2")}</span> {paymentCalculation.teacherName}</p>
                      <p className="text-sm text-gray-600"><span className="font-medium">{tx("screens.payments.calculate.page.periodesConcernees")}</span> {selectedPeriod ? selectedPeriod.name : tx("screens.common.nonDefinie")}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600"><span className="font-medium">{tx("screens.common.type")}</span> {
                        paymentCalculation.configType === 'salary' ? tx("screens.common.salarie") :
                        paymentCalculation.configType === 'hourly' ? tx("screens.common.horaire") : tx("screens.common.mixte")
                      }</p>
                      <p className="text-sm text-gray-600"><span className="font-medium">{tx("screens.common.statut2")}</span> {tx("screens.common.calcule")}</p>
                    </div>
                  </div>
                  
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-4">
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 text-sm">
                      <div>
                        <div className="font-medium text-gray-700">{tx("screens.common.montantDeBase")}</div>
                        <div className="text-lg font-bold text-green-700">
                          {formatFCFA(paymentCalculation.salaryAmount || 0)}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium text-gray-700">{tx("screens.common.heuresSupplementaires")}</div>
                        <div className="text-lg font-bold text-blue-700">
                          {formatFCFA(paymentCalculation.totalHourlyAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium text-gray-700">{tx("screens.common.bonus")}</div>
                        <div className="text-lg font-bold text-purple-700">
                          {formatFCFA(paymentCalculation.bonusAmount)}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium text-gray-700">{tx("screens.common.deductions")}</div>
                        <div className="text-lg font-bold text-red-700">
                          {formatFCFA(paymentCalculation.deductions)}
                        </div>
                      </div>
                      <div>
                        <div className="font-medium text-gray-700">{tx("screens.payments.calculate.page.totalNetAPayer")}</div>
                        <div className="text-xl font-bold text-green-800">
                          {formatFCFA(paymentCalculation.totalAmount)}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Disclaimer */}
                <div className="mt-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                  <p className="text-xs text-blue-700 text-center">
                    {tx("screens.payments.calculate.page.documentGenereAutomatiquementValideSansSigna")}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {result && (
        <Card>
          <CardHeader>
            <CardTitle>{tx("screens.payments.calculate.page.resultatsDetaillesParEnseignant")}</CardTitle>
            <CardDescription>
              {txn("screens.payments.calculate.page.calculeSIgnoreSErreurS2", { calculated: result.calculated, skipped: result.skipped, errors: result.errors })}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto rounded-lg border border-border/70">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-muted-foreground border-b border-border/70 bg-muted/30">
                    <th className="py-3 px-3">{tx("screens.common.enseignant")}</th>
                    <th className="py-3 px-3">{tx("screens.common.statut")}</th>
                    <th className="py-3 px-3">{tx("screens.common.type2")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.heuresValidees")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.heuresSup")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.payments.calculate.page.salaireBase")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.heures")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.bonus")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.deductions")}</th>
                    <th className="py-3 px-3 text-right">{tx("screens.common.total")}</th>
                    <th className="py-3 px-3">{tx("screens.payments.calculate.page.info")}</th>
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((r, idx) => {
                    // Get teacher name from multiple sources
                    const teacher = r.teacherId ? teachers.find(t => t.id === r.teacherId) : undefined;
                    const teacherName = r.teacherName && r.teacherName !== "Unknown"
                      ? r.teacherName
                      : r.teacherId && teacherNameById[r.teacherId]
                        ? teacherNameById[r.teacherId]
                        : teacher
                          ? `${teacher.firstName || ''} ${teacher.lastName || ''}`.trim()
                          : r.teacherId || "Enseignant inconnu";
                    
                    return (
                      <tr key={idx} className="border-t">
                        <td className="py-2 pr-3 font-medium">{teacherName}</td>
                        <td className="py-2 pr-3">
                          <Badge 
                            variant={r.status === "calculated" ? "default" : r.status === "skipped" ? "secondary" : "destructive"}
                            className="capitalize"
                          >
                            {r.status === "calculated" ? tx("screens.common.calcule") : r.status === "skipped" ? tx("screens.payments.calculate.page.ignore") : r.status}
                          </Badge>
                        </td>
                        <td className="py-2 pr-3">{formatPaymentType(r.paymentType)}</td>
                        <td className="py-2 pr-3 text-right font-mono">
                          {toNumber(r.totalHours).toFixed(2)}h
                          {/* Ventilation par origine : c'est elle qui rend
                              vérifiable qu'un enseignant du professionnel est
                              bien payé sur ses séances. */}
                          {r.hoursBySource &&
                            (toNumber(r.hoursBySource.academique) > 0 ||
                              toNumber(r.hoursBySource.professionnel) > 0) && (
                              <div className="text-[11px] text-gray-500 font-sans">
                                {toNumber(r.hoursBySource.academique) > 0 &&
                                  tx("screens.payments.calculate.page.acadH", { academique: toNumber(r.hoursBySource.academique).toFixed(1) })}
                                {toNumber(r.hoursBySource.academique) > 0 &&
                                  toNumber(r.hoursBySource.professionnel) > 0 &&
                                  " · "}
                                {toNumber(r.hoursBySource.professionnel) > 0 &&
                                  tx("screens.payments.calculate.page.proH", { professionnel: toNumber(r.hoursBySource.professionnel).toFixed(1) })}
                              </div>
                            )}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono">{toNumber(r.overtimeHours).toFixed(2)}h</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatFCFA(toNumber(r.baseAmount))}</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatFCFA(toNumber(r.overtimeAmount))}</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatFCFA(toNumber(r.bonusAmount))}</td>
                        <td className="py-2 pr-3 text-right font-mono">{formatFCFA(toNumber(r.deductions))}</td>
                        <td className="py-2 pr-3 font-mono">
                          {typeof r.totalAmount === "number" && r.totalAmount > 0 
                            ? formatFCFA(r.totalAmount) 
                            : "-"}
                        </td>
                        <td className="py-2 pr-3 text-sm text-gray-600">
                          {r.skipReason && (
                            <Badge variant="outline" className="mr-1 font-mono text-[10px]">
                              {SKIP_REASON_LABELS[r.skipReason] ?? r.skipReason}
                            </Badge>
                          )}
                          {r.error || r.message || ""}
                        </td>
                      </tr>
                    );
                  })}
                  {result.results.length === 0 && (
                    <tr>
                      <td colSpan={11} className="py-4 text-center text-gray-500">{tx("screens.common.aucunResultat")}</td>
                    </tr>
                  )}
                </tbody>
                {batchRows.length > 0 && (
                  <tfoot>
                    <tr className="border-t border-border bg-muted/40 font-semibold">
                      <td className="py-3 px-3" colSpan={3}>{tx("screens.payments.calculate.page.totaux")}</td>
                      <td className="py-3 px-3 text-right font-mono">{batchTotals.totalHours.toFixed(2)}h</td>
                      <td className="py-3 px-3 text-right font-mono">{batchTotals.overtimeHours.toFixed(2)}h</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(batchTotals.baseAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(batchTotals.overtimeAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(batchTotals.bonusAmount)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(batchTotals.deductions)}</td>
                      <td className="py-3 px-3 text-right font-mono">{formatFCFA(batchTotals.totalAmount)}</td>
                      <td className="py-3 px-3"></td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
