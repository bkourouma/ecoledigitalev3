"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Alert,
  AlertDescription,
} from "@ecoledigitale/ui";
import DatePickerFr from "@/components/DatePickerFr";
import {
  Plus,
  Trash2,
  Calendar,
  Percent,
  AlertTriangle,
  CheckCircle2,
  Save,
  X,
  Loader2,
} from "lucide-react";
import { useAcademicYears } from "@/lib/hooks/use-academic-years";
import { useCycles } from "@/lib/hooks/use-cycles";
import { useProgrammes } from "@/lib/hooks/use-programmes";
import { useCreateTuitionSchedule, useUpdateTuitionSchedule, CreateTuitionScheduleData, generateInstallments } from "@/lib/hooks/use-tuition-schedules";

interface Installment {
  percentage: number;
  dueDate: string;
  label: string;
}

interface CreateScheduleFormProps {
  initialData?: any;
  onSuccess: () => void;
  onCancel: () => void;
  onEditExisting?: (scheduleId: string) => void;
}

export function CreateScheduleForm({ initialData, onSuccess, onCancel, onEditExisting }: CreateScheduleFormProps) {
  const [scheduleName, setScheduleName] = useState("");
  const [academicYearId, setAcademicYearId] = useState("");
  const [cycleId, setCycleId] = useState("");
  const [programmeId, setProgrammeId] = useState("");
  const [installments, setInstallments] = useState<Installment[]>([
    { percentage: 40, dueDate: "", label: tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.n1erTrimestre") },
    { percentage: 30, dueDate: "", label: tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.n2emeTrimestre") },
    { percentage: 30, dueDate: "", label: tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.n3emeTrimestre") },
  ]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);

  const { data: academicYearsResponse, isLoading: loadingAcademicYears } = useAcademicYears();
  const academicYears = academicYearsResponse?.data ?? [];

  const { data: cyclesResponse, isLoading: loadingCycles } = useCycles();
  const cycles = cyclesResponse?.data ?? [];

  const { data: programmesResponse, isLoading: loadingProgrammes } = useProgrammes({
    cycleId: cycleId && cycleId !== "all" ? cycleId : undefined,
    limit: 100,
  });
  const programmes = programmesResponse?.data ?? [];

  const { createSchedule, loading: creating } = useCreateTuitionSchedule();
  const { updateSchedule } = useUpdateTuitionSchedule();

  const cycleOptions = [
    { id: null, name: tx("screens.common.tousLesCycles") },
    ...cycles.map((cycle: any) => ({ id: cycle.id, name: cycle.name })),
  ];

  useEffect(() => {
    if (initialData) {
      setScheduleName(initialData.scheduleName);
      setAcademicYearId(initialData.academicYearId || "");
      setCycleId(initialData.cycleId || "");
      setProgrammeId((initialData as any).programmeId || "");
      setInstallments(initialData.installments || []);
    } else if (academicYears.length > 0 && !academicYearId) {
      const active = academicYears.find((y: any) => y.isActive) || academicYears[0];
      setAcademicYearId(active.id);
    }
  }, [initialData, academicYears]);

  useEffect(() => {
    setProgrammeId("");
  }, [cycleId]);

  const addInstallment = () => {
    setInstallments([
      ...installments,
      { percentage: 0, dueDate: "", label: tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.emeEcheance", { value: installments.length + 1 }) },
    ]);
  };

  const removeInstallment = (index: number) => {
    if (installments.length > 1) {
      setInstallments(installments.filter((_, i) => i !== index));
    }
  };

  const updateInstallment = (index: number, field: keyof Installment, value: string | number) => {
    const updated = [...installments];
    updated[index] = { ...updated[index], [field]: value };
    setInstallments(updated);
  };

  const validateForm = (): string[] => {
    const formErrors: string[] = [];

    if (!scheduleName.trim()) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.leNomDeLEcheancierEst"));
    }

    if (!academicYearId) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lAnneeAcademiqueEstRequise"));
    }

    if (cycleId && cycleId !== "all" && !programmeId) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.laFiliereEstRequiseQuandUn"));
    }

    if (installments.length === 0) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.auMoinsUneEcheanceEstRequise"));
    }

    const totalPercentage = installments.reduce((sum, inst) => sum + inst.percentage, 0);
    if (Math.abs(totalPercentage - 100) > 0.01) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.leTotalDesPourcentagesDoitEtre"));
    }

    installments.forEach((inst, index) => {
      if (!inst.label.trim()) {
        formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.leLibelleDeLEcheanceEst", { value: index + 1 }));
      }
      if (!inst.dueDate) {
        formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.laDateDEcheanceEstRequise", { value: index + 1 }));
      }
      if (inst.percentage <= 0) {
        formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lePourcentageDeLEcheanceDoit", { value: index + 1 }));
      }
    });

    const dates = installments.map(inst => inst.dueDate).filter(Boolean);
    const uniqueDates = new Set(dates);
    if (dates.length !== uniqueDates.size) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lesDatesDEcheanceDoiventEtre"));
    }

    const sortedDates = [...dates].sort();
    if (JSON.stringify(dates) !== JSON.stringify(sortedDates)) {
      formErrors.push(tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lesEcheancesDoiventEtreDansL"));
    }

    return formErrors;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const validationErrors = validateForm();
    if (validationErrors.length > 0) {
      setErrors(validationErrors);
      return;
    }

    setIsSubmitting(true);
    setErrors([]);

    try {
      if (initialData?.id) {
        await updateSchedule(initialData.id, {
          scheduleName,
          installments: installments.map(i => ({
            label: i.label,
            dueDate: i.dueDate.slice(0, 10),
            percentage: Number(i.percentage) || 0,
          })),
        });
      } else {
        const scheduleData: CreateTuitionScheduleData = {
          academicYearId,
          cycleId: cycleId === "all" ? null : (cycleId || null),
          programmeId: cycleId === "all" ? null : (programmeId || null),
          scheduleName,
          installments: installments.map(i => ({
            label: i.label,
            dueDate: i.dueDate.slice(0, 10),
            percentage: Number(i.percentage) || 0,
          })),
        };

        const created = await createSchedule(scheduleData);

        try {
          await generateInstallments({ scheduleId: created.id, overwriteExisting: false });
        } catch (genError: any) {
          const errorMessage = genError?.message || genError?.error || tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.erreurInconnueLorsDeLaGeneration");
          setErrors([
            tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lEcheancierAEteCreeMais", { errorMessage }),
          ]);
          onSuccess();
          return;
        }
      }

      onSuccess();
    } catch (error: any) {
      let errorMessage = error instanceof Error ? error.message : tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.erreurLorsDeLaSauvegardeVeuillez");

      if (errorMessage.includes("already exists") || errorMessage.includes("Duplicate Schedule")) {
        const existingScheduleId = error?.existingScheduleId;

        if (existingScheduleId) {
          errorMessage = tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.unEcheancierAvecLeNomExiste", { scheduleName });
          setErrors([errorMessage, tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.idExistingSchedule", { existingScheduleId })]);
        } else {
          errorMessage = tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.unEcheancierAvecLeNomExiste2", { scheduleName });
          setErrors([errorMessage]);
        }
      } else {
        setErrors([errorMessage]);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const totalPercentage = installments.reduce((sum, inst) => sum + (Number(inst.percentage) || 0), 0);
  const isPercentageValid = Math.abs(totalPercentage - 100) < 0.01;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.informationsGenerales")}</CardTitle>
          <CardDescription>
            {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.definissezLesParametresDeBaseDe")}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="scheduleName">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.nomDeLEcheancier")}</Label>
              <Input
                id="scheduleName"
                value={scheduleName}
                onChange={(e) => setScheduleName(e.target.value)}
                placeholder={tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.exEcheancierStandard20242025")}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="academicYear">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.anneeAcademique")}</Label>
              <Select value={academicYearId} onValueChange={setAcademicYearId} disabled={loadingAcademicYears}>
                <SelectTrigger>
                  <SelectValue placeholder={loadingAcademicYears ? tx("screens.common.chargement2") : tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.selectionnerLAnnee")} />
                </SelectTrigger>
                <SelectContent>
                  {(academicYears || []).map((year) => (
                    <SelectItem key={year.id} value={year.id}>
                      {year.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="cycle">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.cycleOptionnel")}</Label>
            <Select value={cycleId} onValueChange={setCycleId} disabled={loadingCycles}>
              <SelectTrigger>
                <SelectValue placeholder={loadingCycles ? tx("screens.common.chargement2") : tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.selectionnerLeCycle")} />
              </SelectTrigger>
              <SelectContent>
                {cycleOptions.map((cycle) => (
                  <SelectItem key={cycle.id || "all"} value={cycle.id || "all"}>
                    {cycle.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-gray-600">
              {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.laissezVidePourAppliquerATous")}
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="programme">{txn("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.filiere", { value: cycleId && cycleId !== "all" ? "*" : tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.optionnel") })}</Label>
            <Select
              value={!cycleId || cycleId === "all" ? (programmeId || "all") : programmeId}
              onValueChange={(value) => setProgrammeId(value === "all" ? "" : value)}
              disabled={loadingProgrammes || !cycleId || cycleId === "all"}
            >
              <SelectTrigger>
                <SelectValue
                  placeholder={
                    !cycleId || cycleId === "all"
                      ? tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.selectionnezDAbordUnCycle")
                      : loadingProgrammes
                        ? tx("screens.common.chargement2")
                        : tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.selectionnerLaFiliere")
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {(!cycleId || cycleId === "all") ? <SelectItem value="all">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.toutesLesFilieres")}</SelectItem> : null}
                {(programmes || []).map((programme: any) => (
                  <SelectItem key={programme.id} value={programme.id}>
                    {programme.name} ({programme.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-gray-600">
              {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.laListeDesFilieresEstFiltree")}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.echeancesDePaiement")}</CardTitle>
              <CardDescription>
                {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.definissezLesPourcentagesEtDatesD")}
              </CardDescription>
            </div>
            <Button type="button" variant="outline" onClick={addInstallment}>
              <Plus className="h-4 w-4 mr-2" />
              {tx("screens.common.ajouter")}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {installments.map((installment, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.1, duration: 0.3 }}
              className="border rounded-lg p-4 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h4 className="font-medium">{txn("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.echeance", { value: index + 1 })}</h4>
                {installments.length > 1 && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => removeInstallment(index)}
                    className="text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-2">
                  <Label>{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.libelle")}</Label>
                  <Input
                    value={installment.label}
                    onChange={(e) => updateInstallment(index, "label", e.target.value)}
                    placeholder={tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.ex1erTrimestre")}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label>{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.pourcentage")}</Label>
                  <div className="relative">
                    <Input
                      type="number"
                      value={installment.percentage}
                      onChange={(e) => updateInstallment(index, "percentage", parseFloat(e.target.value) || 0)}
                      placeholder="0"
                      min="0"
                      max="100"
                      step="0.01"
                      required
                    />
                    <Percent className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.dateDEcheance")}</Label>
                  <div className="relative">
                    <DatePickerFr
                      value={installment.dueDate}
                      onChange={(iso) => updateInstallment(index, "dueDate", iso)}
                    />
                    <Calendar className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
                  </div>
                </div>
              </div>
            </motion.div>
          ))}

          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <span className="font-medium">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.totalDesPourcentages")}</span>
              <div className="flex items-center gap-2">
                <span className={`font-bold text-lg ${
                  isPercentageValid ? "text-green-600" : "text-red-600"
                }`}>
                  {totalPercentage.toFixed(2)}%
                </span>
                {isPercentageValid ? (
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600" />
                )}
              </div>
            </div>
            {!isPercentageValid && (
              <p className="text-sm text-red-600 mt-2">
                {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.leTotalDoitEtreEgalA")}
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {errors.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="whitespace-pre-line">
            <ul className="list-disc list-inside space-y-1">
              {errors
                .filter(error => !error.startsWith("ID_EXISTING_SCHEDULE:"))
                .map((error, index) => (
                <li key={index}>{error}</li>
              ))}
            </ul>
            {errors.some(error => error.startsWith("ID_EXISTING_SCHEDULE:")) && (
              <div className="mt-4 pt-4 border-t border-red-200">
                <p className="text-sm font-medium mb-2">{tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.actionsPossibles")}</p>
                <div className="flex gap-2 flex-wrap">
                  {onEditExisting && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        const existingScheduleId = errors.find(e => e.startsWith("ID_EXISTING_SCHEDULE:"))?.split(":")[1];
                        if (existingScheduleId) {
                          onEditExisting(existingScheduleId);
                          setErrors([]);
                        }
                      }}
                    >
                      {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.modifierLEcheancierExistant")}
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setScheduleName(`${scheduleName} (Copie)`);
                      setErrors([]);
                    }}
                  >
                    {tx("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.utiliserUnNomDifferent")}
                  </Button>
                </div>
              </div>
            )}
          </AlertDescription>
        </Alert>
      )}

      <div className="flex gap-3 pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSubmitting}
          className="flex-1"
        >
          <X className="h-4 w-4 mr-2" />
          {tx("screens.common.annuler")}
        </Button>
        <Button
          type="submit"
          disabled={isSubmitting || creating || !isPercentageValid || loadingAcademicYears || loadingCycles || loadingProgrammes}
          className="flex-1"
        >
          {(isSubmitting || creating) ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              {tx("screens.common.sauvegarde")}
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              {txn("screens.gDashboard.admin.finances.tuitionSchedules.components.createScheduleForm.lEcheancier", { value: initialData ? tx("screens.common.modifier") : tx("screens.common.creer2") })}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}
