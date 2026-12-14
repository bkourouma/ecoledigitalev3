"use client";

import { tx, txn } from "@/platform/i18n/tx";
import { useMemo } from "react";
import { useForm } from "react-hook-form";
import { User } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import {
  CreateTeacherPaymentConfig,
  UpdateTeacherPaymentConfig,
  TeacherPaymentConfig,
  PaymentConfigType,
} from "@ecoledigitale/contracts";
import { useAllTeachers } from "@/lib/hooks/use-teachers";
import { SearchableSelect } from "@/components/SearchableSelect";
import DatePickerFr from "@/components/DatePickerFr";

const teacherPaymentConfigFormSchema = z.object({
  teacherId: z.string().uuid(tx("screens.components.payments.antdTeacherPaymentConfigForm.veuillezSelectionnerUnEnseignant")),
  configType: z.enum(["salary", "hourly", "mixed"], {
    required_error: tx("screens.components.payments.antdTeacherPaymentConfigForm.leTypeDeConfigurationEstRequis"),
  }),
  monthlySalary: z.number().positive(tx("screens.components.payments.antdTeacherPaymentConfigForm.leSalaireMensuelDoitEtrePositif")).optional(),
  annualSalary: z.number().positive(tx("screens.components.payments.antdTeacherPaymentConfigForm.leSalaireAnnuelDoitEtrePositif")).optional(),
  defaultHourlyRate: z.number().positive(tx("screens.components.payments.antdTeacherPaymentConfigForm.leTauxHoraireDoitEtrePositif")).optional(),
  overtimeThreshold: z.number().int().positive(tx("screens.components.payments.antdTeacherPaymentConfigForm.leSeuilDoitEtreUnNombre")).default(40),
  overtimeMultiplier: z.number().positive(tx("screens.components.payments.antdTeacherPaymentConfigForm.leMultiplicateurDoitEtrePositif")).default(1.5),
  effectiveFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
  effectiveTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")).optional().or(z.literal("")),
}).refine((data) => {
  // If configType is salary or mixed, monthlySalary or annualSalary must be provided
  if ((data.configType === "salary" || data.configType === "mixed") && !data.monthlySalary && !data.annualSalary) {
    return false;
  }
  return true;
}, {
  message: tx("screens.components.payments.antdTeacherPaymentConfigForm.leSalaireMensuelOuAnnuelEst"),
  path: ["monthlySalary"],
}).refine((data) => {
  // If configType is hourly or mixed, defaultHourlyRate must be provided
  if ((data.configType === "hourly" || data.configType === "mixed") && !data.defaultHourlyRate) {
    return false;
  }
  return true;
}, {
  message: tx("screens.components.payments.antdTeacherPaymentConfigForm.leTauxHoraireEstRequisPour"),
  path: ["defaultHourlyRate"],
}).refine((data) => {
  // If effectiveTo is provided, it must be after effectiveFrom
  if (data.effectiveTo && data.effectiveTo !== "" && data.effectiveFrom) {
    return new Date(data.effectiveTo) > new Date(data.effectiveFrom);
  }
  return true;
}, {
  message: tx("screens.components.payments.antdTeacherPaymentConfigForm.laDateDeFinDoitEtre"),
  path: ["effectiveTo"],
});

type TeacherPaymentConfigFormData = z.infer<typeof teacherPaymentConfigFormSchema>;

interface AntdTeacherPaymentConfigFormProps {
  config?: TeacherPaymentConfig;
  onSubmit: (data: CreateTeacherPaymentConfig | UpdateTeacherPaymentConfig) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

const configTypes: { value: PaymentConfigType; label: string }[] = [
  { value: "salary", get label() { return tx("screens.common.salaireFixe"); } },
  { value: "hourly", get label() { return tx("screens.common.tauxHoraire"); } },
  { value: "mixed", get label() { return tx("screens.common.mixteSalaireHoraire"); } },
];

export function AntdTeacherPaymentConfigForm({ 
  config, 
  onSubmit, 
  onCancel, 
  isLoading = false 
}: AntdTeacherPaymentConfigFormProps) {
  const { data: teachersData, isLoading: isLoadingTeachers } = useAllTeachers();
  const teachers = teachersData?.data || [];

  const teacherOptions = useMemo(
    () =>
      teachers.map((teacher) => ({
        value: teacher.id,
        label: `${teacher.firstName} ${teacher.lastName} (${teacher.email})`,
      })),
    [teachers]
  );

  const form = useForm<TeacherPaymentConfigFormData>({
    resolver: zodResolver(teacherPaymentConfigFormSchema),
    defaultValues: {
      teacherId: config?.teacherId || "",
      configType: config?.configType || "salary",
      monthlySalary: config?.monthlySalary,
      annualSalary: config?.annualSalary,
      defaultHourlyRate: config?.defaultHourlyRate,
      overtimeThreshold: config?.overtimeThreshold || 40,
      overtimeMultiplier: config?.overtimeMultiplier || 1.5,
      effectiveFrom: config?.effectiveFrom 
        ? (typeof config.effectiveFrom === 'string' 
            ? config.effectiveFrom.substring(0, 10)
            : new Date(config.effectiveFrom).toISOString().split('T')[0])
        : new Date().toISOString().split('T')[0],
      effectiveTo: config?.effectiveTo 
        ? (typeof config.effectiveTo === 'string' 
            ? config.effectiveTo.substring(0, 10)
            : new Date(config.effectiveTo).toISOString().split('T')[0])
        : "",
    },
  });

  const configType = form.watch("configType");

  const handleSubmit = async (data: TeacherPaymentConfigFormData) => {
    try {
      const dataToSubmit = {
        ...data,
        effectiveTo: data.effectiveTo && data.effectiveTo !== "" ? data.effectiveTo : undefined,
      };
      await onSubmit(dataToSubmit);
    } catch (error) {
      console.error("Error submitting form:", error);
      alert(tx("screens.common.erreurLorsDeLEnregistrementVerifiez"));
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="teacherId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.common.enseignant3")}</FormLabel>
              <FormControl>
                <SearchableSelect
                  value={field.value}
                  onChange={field.onChange}
                  disabled={isLoadingTeachers}
                  icon={<User className="h-4 w-4 shrink-0 text-muted-foreground" />}
                  placeholder={
                    isLoadingTeachers ? tx("screens.components.payments.antdTeacherPaymentConfigForm.chargementDesEnseignants") : tx("screens.components.payments.antdTeacherPaymentConfigForm.selectionnezUnEnseignant")
                  }
                  searchPlaceholder={tx("screens.common.rechercherUnEnseignant")}
                  options={teacherOptions}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="configType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.typeDeConfiguration")}</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnezUnType")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {configTypes.map((type) => (
                    <SelectItem key={type.value} value={type.value}>
                      {type.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {(configType === "salary" || configType === "mixed") && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="monthlySalary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{txn("screens.components.payments.antdTeacherPaymentConfigForm.salaireMensuel", { value: configType === "salary" ? "*" : "" })}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="1"
                      placeholder="250000"
                      {...field}
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="annualSalary"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.salaireAnnuelOptionnel")}</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      step="1"
                      placeholder="3000000"
                      {...field}
                      value={field.value || ""}
                      onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}

        {(configType === "hourly" || configType === "mixed") && (
          <FormField
            control={form.control}
            name="defaultHourlyRate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.tauxHoraireParDefaut")}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="1"
                    placeholder="25000"
                    {...field}
                    value={field.value || ""}
                    onChange={(e) => field.onChange(e.target.value ? parseFloat(e.target.value) : undefined)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="overtimeThreshold"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.seuilHeuresSupplementaires")}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    placeholder="40"
                    {...field}
                    value={field.value || 40}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 40)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="overtimeMultiplier"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.multiplicateurHeuresSup")}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.1"
                    placeholder="1.5"
                    {...field}
                    value={field.value || 1.5}
                    onChange={(e) => field.onChange(parseFloat(e.target.value) || 1.5)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="effectiveFrom"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.payments.antdTeacherPaymentConfigForm.dateDEntreeEnVigueur")}</FormLabel>
                <FormControl>
                  <DatePickerFr
                    value={field.value}
                    onChange={(iso) => field.onChange(iso)}
                    placeholder="jj/mm/aaaa"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="effectiveTo"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.dateDeFinOptionnel")}</FormLabel>
                <FormControl>
                  <DatePickerFr
                    value={field.value || ""}
                    onChange={(iso) => field.onChange(iso || "")}
                    placeholder="jj/mm/aaaa"
                    min={form.watch("effectiveFrom")}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50 transition-colors disabled:opacity-50"
            disabled={isLoading}
          >
            {tx("screens.common.annuler")}
          </button>
          <button
            type="submit"
            className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-green-600 text-white rounded-md hover:from-blue-600 hover:to-green-700 transition-colors disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? tx("screens.common.enregistrement") : tx("screens.common.enregistrer")}
          </button>
        </div>
      </form>
    </Form>
  );
}

