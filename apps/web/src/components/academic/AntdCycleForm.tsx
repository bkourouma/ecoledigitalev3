"use client";

import { tx } from "@/platform/i18n/tx";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import toast from "react-hot-toast";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Textarea,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import {
  CreateCycle,
  UpdateCycle,
  Cycle,
  CycleType,
  CycleStatus,
} from "@ecoledigitale/contracts";

const cycleFormSchema = z.object({
  name: z.string().min(1, tx("screens.components.academic.antdCycleForm.leNomDuCycleEstRequis")).max(255, tx("screens.components.academic.antdCycleForm.leNomNePeutPasDepasser")),
  code: z.string().max(20, tx("screens.components.academic.antdCycleForm.leCodeNePeutPasDepasser")).optional(),
  type: z.enum(["academic", "professional", "short", "certification"], {
    required_error: tx("screens.components.academic.antdCycleForm.leTypeEstRequis"),
  }),
  description: z.string().optional(),
  certificationLevel: z.string().optional(),
  status: z.enum(["draft", "active", "archived"], {
    required_error: tx("screens.common.leStatutEstRequis"),
  }).optional(),
});

type CycleFormData = z.infer<typeof cycleFormSchema>;

interface AntdCycleFormProps {
  cycle?: Cycle;
  onSubmit: (data: CreateCycle | UpdateCycle) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

const cycleTypes: { value: CycleType; label: string }[] = [
  { value: "academic", get label() { return tx("screens.common.academique"); } },
  { value: "professional", get label() { return tx("screens.common.professionnel"); } },
  { value: "short", get label() { return tx("screens.common.formationCourte"); } },
  { value: "certification", get label() { return tx("screens.common.certification"); } },
];

const cycleStatuses: { value: CycleStatus; label: string }[] = [
  { value: "draft", get label() { return tx("screens.common.brouillon"); } },
  { value: "active", get label() { return tx("screens.common.actif"); } },
  { value: "archived", get label() { return tx("screens.common.archive"); } },
];

export function AntdCycleForm({ cycle, onSubmit, onCancel, isLoading = false }: AntdCycleFormProps) {
  const form = useForm<CycleFormData>({
    resolver: zodResolver(cycleFormSchema),
    defaultValues: {
      name: cycle?.name || "",
      code: cycle?.code || undefined,
      type: cycle?.type || "academic",
      description: cycle?.description || "",
      certificationLevel: cycle?.certificationLevel || "",
      status: cycle?.status || "active",
    },
  });

  const handleSubmit = async (data: CycleFormData) => {
    try {
      // Pour la création, définir automatiquement le statut sur 'active'
      // Pour la modification, utiliser le statut du formulaire
      const dataToSubmit = cycle 
        ? { ...data, status: (data.status || cycle.status) as CycleStatus } 
        : { ...data, status: 'active' as CycleStatus };
      
      await onSubmit(dataToSubmit);
    } catch (error: any) {
      console.error("Error submitting form:", error);
      
      // Extract error message
      const errorMessage = error?.message || tx("screens.common.erreurLorsDeLEnregistrementVerifiez");
      
      // If error is related to code field, set error on that field
      if (error?.field === "code" || errorMessage.includes("code")) {
        form.setError("code", {
          type: "manual",
          message: errorMessage.includes("existe déjà") || errorMessage.includes("already exists")
            ? tx("screens.common.unCycleAvecCeCodeExiste")
            : errorMessage
        });
        toast.error(errorMessage, {
          duration: 5000,
          position: "top-center"
        });
      } else {
        // Show general error toast
        toast.error(errorMessage, {
          duration: 5000,
          position: "top-center"
        });
      }
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.antdCycleForm.nomDuCycle")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.common.exBtsServicesInformatiques")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="code"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.code")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.common.exBtsSio")} value={field.value ?? ""} onChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.type2")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnezUnType")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {cycleTypes.map((type) => (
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

          <FormField
            control={form.control}
            name="certificationLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.niveauDeCertification")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.common.exBac2Bac3")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.common.description")}</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={tx("screens.common.descriptionDuCycleAcademique")}
                  className="min-h-[80px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Champ de statut visible uniquement lors de la modification */}
        {cycle && (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.statut")}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.components.academic.antdCycleForm.selectionnezUnStatut")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {cycleStatuses.map((status) => (
                      <SelectItem key={status.value} value={status.value}>
                        {status.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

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
            className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-500 to-purple-600 text-white rounded-md hover:from-blue-600 hover:to-purple-700 transition-colors disabled:opacity-50"
            disabled={isLoading}
          >
            {isLoading ? tx("screens.common.enregistrement") : tx("screens.common.enregistrer")}
          </button>
        </div>
      </form>
    </Form>
  );
}
