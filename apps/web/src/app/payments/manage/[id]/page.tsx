"use client";

import { tx } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useRouter, useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Badge,
} from "@ecoledigitale/ui";
import {
  ArrowLeft,
  FileText,
  Loader2,
  AlertCircle,
  Clock,
  CheckCircle,
  DollarSign,
} from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

interface Payment {
  id: string;
  teacher_name: string;
  teacher_email: string;
  period_name: string;
  payment_type: string;
  base_amount: string;
  overtime_amount: string;
  bonus_amount: string;
  deductions: string;
  total_amount: string;
  currency: string;
  status: 'calculated' | 'approved' | 'paid' | 'cancelled';
  calculated_at: string;
  approved_at?: string;
  paid_at?: string;
  hour_details: HourDetail[];
}

/**
 * Ligne de justification d'un montant (feature 031). `source` dit de quel
 * module vient l'heure ; `hourlyRate` et `hoursCount` sont ceux figés au
 * calcul — une révision de tarif ne les modifie pas.
 */
interface HourDetail {
  id: string;
  source: 'academique' | 'professionnel';
  sessionDate: string | null;
  intitule: string | null;
  code: string | null;
  cohorteLibelle: string | null;
  hoursCount: number;
  hourlyRate: number;
  amount: number;
  isOvertime: boolean;
}

const statusConfig = {
  calculated: { get label() { return tx("screens.common.calcule"); }, color: 'bg-blue-100 text-blue-800', icon: Clock },
  approved: { get label() { return tx("screens.common.approuve"); }, color: 'bg-green-100 text-green-800', icon: CheckCircle },
  paid: { get label() { return tx("screens.common.paye"); }, color: 'bg-gray-100 text-gray-800', icon: DollarSign },
  cancelled: { get label() { return tx("screens.common.annule"); }, color: 'bg-red-100 text-red-800', icon: Clock },
};

async function fetchPayment(id: string): Promise<Payment> {
  const response = await fetch(`/api/v1/teacher-payments/${id}`);
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || "Failed to fetch payment");
  }
  const payload = await response.json();
  // The API returns { data: {...} }
  const payment = payload.data;
  
  // Map the API response to our Payment interface
  return {
    id: payment.id,
    teacher_name: payment.teacherName || payment.teacher_name || 'Unknown',
    teacher_email: payment.teacherEmail || payment.teacher_email || '',
    period_name: payment.periodName || payment.period_name || '',
    payment_type: payment.paymentType || payment.payment_type || '',
    base_amount: (payment.baseAmount || payment.base_amount || 0).toString(),
    overtime_amount: (payment.overtimeAmount || payment.overtime_amount || 0).toString(),
    bonus_amount: (payment.bonusAmount || payment.bonus_amount || 0).toString(),
    deductions: (payment.deductions || 0).toString(),
    total_amount: (payment.totalAmount || payment.total_amount || 0).toString(),
    currency: payment.currency || 'XOF',
    status: payment.status || 'calculated',
    calculated_at: payment.calculatedAt || payment.calculated_at || '',
    approved_at: payment.approvedAt || payment.approved_at,
    paid_at: payment.paidAt || payment.paid_at,
    hour_details: Array.isArray(payment.hourDetails)
      ? payment.hourDetails.map((d: any) => ({
          id: d.id,
          source: d.source ?? 'academique',
          sessionDate: d.sessionDate ?? null,
          intitule: d.intitule ?? d.courseTitle ?? null,
          code: d.code ?? null,
          cohorteLibelle: d.cohorteLibelle ?? null,
          hoursCount: Number(d.hoursCount ?? 0),
          hourlyRate: Number(d.hourlyRate ?? 0),
          amount: Number(d.amount ?? 0),
          isOvertime: Boolean(d.isOvertime),
        }))
      : [],
  };
}

export default function PaymentDetailsPage() {
  const router = useRouter();
  const params = useParams();
  const paymentId = params.id as string;
  const { toast } = useToast();

  const { data: payment, isLoading, error } = useQuery<Payment>({
    queryKey: ["payment", paymentId],
    queryFn: () => fetchPayment(paymentId),
    enabled: !!paymentId,
  });

  const formatCurrency = (amount: string, currency: string = 'XOF') => {
    const numAmount = parseFloat(amount) || 0;
    return new Intl.NumberFormat(formatLocale(), {
      style: 'decimal',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(numAmount) + ' FCFA';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString(formatLocale(), {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center justify-center py-16">
          <div className="text-center space-y-4">
            <div className="bg-gradient-to-br from-blue-100 to-green-100 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
            <p className="text-gray-600 text-lg">{tx("screens.payments.manage.pId.page.chargementDesDetailsDuPaiement")}</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="container mx-auto px-6 py-8 max-w-4xl">
        <div className="flex items-center gap-4 mb-8">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push("/payments/manage")}
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            {tx("screens.common.retour")}
          </Button>
        </div>
        <Card className="border-red-200 bg-red-50">
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <AlertCircle className="h-8 w-8 text-red-600" />
              <div>
                <h3 className="text-lg font-semibold text-red-900">{tx("screens.common.erreur")}</h3>
                <p className="text-red-700">
                  {error instanceof Error ? error.message : tx("screens.payments.manage.pId.page.paiementIntrouvableLePaiementDemandeN")}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const StatusIcon = statusConfig[payment.status].icon;

  return (
    <div className="container mx-auto px-6 py-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6 flex max-w-full flex-col items-start gap-2 overflow-x-auto md:mb-8 md:gap-3">
        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push("/payments/manage")}
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          {tx("screens.common.retour")}
        </Button>
        <div>
          <h1 className="whitespace-nowrap font-bold bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent text-2xl leading-tight md:text-3xl">
            {tx("screens.payments.manage.pId.page.detailsDuPaiement")}
          </h1>
          <p className="whitespace-nowrap text-muted-foreground text-sm md:text-base">
            {tx("screens.payments.manage.pId.page.informationsDetailleesDuPaiement")}
          </p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Teacher Information */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>{tx("screens.payments.manage.pId.page.informationsDeLEnseignant")}</span>
            </CardTitle>
            <CardDescription>
              {tx("screens.payments.manage.pId.page.informationsPersonnellesDeLEnseignantConcern")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.common.nom3")}</span>
                <p className="text-gray-900 text-lg font-semibold">{payment.teacher_name}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.common.email2")}</span>
                <p className="text-gray-900 text-lg">
                  {payment.teacher_email && payment.teacher_email.trim() ? (
                    payment.teacher_email
                  ) : (
                    <span className="text-gray-400 italic">{tx("screens.common.nonRenseigne")}</span>
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Payment Information */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span>{tx("screens.payments.manage.pId.page.informationsDuPaiement")}</span>
            </CardTitle>
            <CardDescription>
              {tx("screens.payments.manage.pId.page.detailsGenerauxDuPaiement")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.common.periode3")}</span>
                <p className="text-gray-900 text-lg font-semibold">{payment.period_name}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.payments.manage.pId.page.typeDePaiement")}</span>
                <p className="text-gray-900 text-lg font-semibold">{payment.payment_type}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.common.statut2")}</span>
                <div className="mt-1">
                  <Badge className={statusConfig[payment.status].color}>
                    <StatusIcon className="w-3 h-3 mr-1" />
                    {statusConfig[payment.status].label}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">{tx("screens.payments.manage.pId.page.idDuPaiement")}</span>
                <p className="text-gray-900 text-sm font-mono">{payment.id}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Amount Breakdown */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <DollarSign className="h-5 w-5" />
              <span>{tx("screens.payments.manage.pId.page.detailDesMontants")}</span>
            </CardTitle>
            <CardDescription>
              {tx("screens.payments.manage.pId.page.repartitionDetailleeDesMontantsDuPaiement")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.montantDeBase")}</span>
                <span className="font-semibold text-gray-900 text-lg">
                  {formatCurrency(payment.base_amount, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.heuresSupplementaires")}</span>
                <span className="font-semibold text-gray-900 text-lg">
                  {formatCurrency(payment.overtime_amount, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.bonus")}</span>
                <span className="font-semibold text-gray-900 text-lg">
                  {formatCurrency(payment.bonus_amount, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.deductions")}</span>
                <span className="font-semibold text-red-600 text-lg">
                  -{formatCurrency(payment.deductions, payment.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center py-3 mt-4 pt-4 border-t-2 border-gray-300">
                <span className="text-gray-900 font-bold text-xl">{tx("screens.common.total2")}</span>
                <span className="text-green-600 font-bold text-2xl">
                  {formatCurrency(payment.total_amount, payment.currency)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Détail horaire — feature 031. C'est ce qui rend un montant opposable :
            chaque ligne renvoie à une séance identifiable, avec son origine. */}
        {payment.hour_details.length > 0 && (
          <Card className="shadow-lg lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                <span>{tx("screens.payments.manage.pId.page.detailDesHeures")}</span>
              </CardTitle>
              <CardDescription>
                {tx("screens.payments.manage.pId.page.chaqueLigneJustifieUnePartDu")}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{tx("screens.common.date")}</th>
                      <th className="px-3 py-2 text-left font-medium">{tx("screens.payments.manage.pId.page.origine")}</th>
                      <th className="px-3 py-2 text-left font-medium">{tx("screens.payments.manage.pId.page.intitule")}</th>
                      <th className="px-3 py-2 text-left font-medium">{tx("screens.common.cohorte")}</th>
                      <th className="px-3 py-2 text-right font-medium">{tx("screens.common.heures")}</th>
                      <th className="px-3 py-2 text-right font-medium">{tx("screens.payments.manage.pId.page.tarif")}</th>
                      <th className="px-3 py-2 text-right font-medium">{tx("screens.common.montant")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {payment.hour_details.map((d) => (
                      <tr key={d.id} className={d.isOvertime ? 'bg-amber-50/50' : undefined}>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {d.sessionDate
                            ? new Date(d.sessionDate).toLocaleDateString(formatLocale())
                            : '—'}
                        </td>
                        <td className="px-3 py-2">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                              d.source === 'professionnel'
                                ? 'bg-indigo-100 text-indigo-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {d.source === 'professionnel' ? tx("screens.common.professionnel") : tx("screens.common.academique")}
                          </span>
                          {d.isOvertime && (
                            <span className="ml-1 text-xs text-amber-700">{tx("screens.payments.manage.pId.page.hSup")}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {d.code && <span className="font-mono text-xs text-gray-500">{d.code} </span>}
                          {d.intitule ?? '—'}
                        </td>
                        <td className="px-3 py-2 text-gray-600">{d.cohorteLibelle ?? '—'}</td>
                        <td className="px-3 py-2 text-right font-mono">{d.hoursCount.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right font-mono">
                          {formatCurrency(String(d.hourlyRate), payment.currency)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-medium">
                          {formatCurrency(String(d.amount), payment.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Status and Dates */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              <span>{tx("screens.payments.manage.pId.page.statutEtDates")}</span>
            </CardTitle>
            <CardDescription>
              {tx("screens.payments.manage.pId.page.historiqueDesStatutsEtDatesImportantes")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.statutActuel")}</span>
                <Badge className={statusConfig[payment.status].color}>
                  <StatusIcon className="w-3 h-3 mr-1" />
                  {statusConfig[payment.status].label}
                </Badge>
              </div>
              <div className="flex justify-between items-center py-2 border-b">
                <span className="text-gray-600 font-medium">{tx("screens.common.calculeLe")}</span>
                <span className="text-gray-900 font-semibold">{formatDate(payment.calculated_at)}</span>
              </div>
              {payment.approved_at && (
                <div className="flex justify-between items-center py-2 border-b">
                  <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.approuveLe")}</span>
                  <span className="text-gray-900 font-semibold">{formatDate(payment.approved_at)}</span>
                </div>
              )}
              {payment.paid_at && (
                <div className="flex justify-between items-center py-2">
                  <span className="text-gray-600 font-medium">{tx("screens.payments.manage.pId.page.payeLe")}</span>
                  <span className="text-gray-900 font-semibold">{formatDate(payment.paid_at)}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <Card className="shadow-lg">
          <CardContent className="pt-6">
            <div className="flex flex-wrap gap-3 justify-end">
              {/* Bulletin officiel — charte des attestations, rendu par l'API.
                  Nouvel onglet : la visionneuse PDF remplacerait la page. */}
              <Button
                onClick={() => window.open(`/api/teacher-payments/${payment.id}/pdf`, "_blank")}
                className="bg-indigo-600 hover:bg-indigo-700 text-white"
              >
                <FileText className="w-4 h-4 mr-2" />
                {tx("screens.payments.manage.pId.page.bulletinDePaiePdf")}
              </Button>
              <Button
                variant="outline"
                onClick={async () => {
                  const { exportTeacherPayslipToWord } = await import("@/lib/utils/payment-export");
                  exportTeacherPayslipToWord({
                    teacherName: payment.teacher_name,
                    teacherEmail: payment.teacher_email,
                    payments: [payment],
                    organisationName: tx("screens.payments.manage.pId.page.imhotepAcademyBulletinDePaieDetaille")
                  });
                }}
                className="bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
              >
                <FileText className="w-4 h-4 mr-2" />
                {tx("screens.payments.manage.pId.page.genererBulletinWord")}
              </Button>
              <Button
                variant="outline"
                onClick={() => router.push("/payments/manage")}
              >
                {tx("screens.common.retourALaListe")}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

