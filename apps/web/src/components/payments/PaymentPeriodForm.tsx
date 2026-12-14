"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
} from "@ecoledigitale/ui";
import { Loader2, AlertCircle } from "lucide-react";
import DatePickerFr from "@/components/DatePickerFr";
import { PaymentPeriod } from "@/lib/hooks/use-payment-periods";

const paymentPeriodFormSchema = z.object({
  name: z.string().min(1, tx("screens.common.leNomEstRequis")).max(100, tx("screens.common.leNomEstTropLong")),
  description: z.string().optional(),
  // Dates OBLIGATOIRES. Elles étaient facultatives, le serveur retenant le
  // mois en cours à défaut. Ce repli n'est plus tenable : depuis que deux
  // périodes peuvent couvrir les mêmes dates, les bornes décident seules
  // quelles heures tombent dans quel bulletin. Une valeur devinée y répondrait
  // à la place du gestionnaire.
  periodStart: z.string().min(1, tx("screens.components.payments.paymentPeriodForm.laDateDeDebutEstRequise")),
  periodEnd: z.string().min(1, tx("screens.components.payments.paymentPeriodForm.laDateDeFinEstRequise")),
}).refine((data) => {
  if (data.periodStart && data.periodEnd) {
    return new Date(data.periodStart) <= new Date(data.periodEnd);
  }
  return true;
}, {
  message: tx("screens.common.laDateDeFinDoitEtre"),
  path: ["periodEnd"],
});

type PaymentPeriodFormData = z.infer<typeof paymentPeriodFormSchema>;

interface PaymentPeriodFormProps {
  period?: PaymentPeriod;
  onSubmit: (data: PaymentPeriodFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

// Helper: previous month first and last day as yyyy-MM-dd
function getPrevMonthRange() {
  const now = new Date();
  const lastPrev = new Date(now.getFullYear(), now.getMonth(), 0);
  const firstPrev = new Date(lastPrev.getFullYear(), lastPrev.getMonth(), 1);
  return {
    start: firstPrev.toISOString().split('T')[0],
    end: lastPrev.toISOString().split('T')[0],
  };
}

export function PaymentPeriodForm({ period, onSubmit, onCancel, isLoading = false }: PaymentPeriodFormProps) {
  const defaultDates = getPrevMonthRange();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const form = useForm<PaymentPeriodFormData>({
    resolver: zodResolver(paymentPeriodFormSchema),
    defaultValues: {
      name: period?.name || "",
      description: period?.description || "",
      periodStart: period?.periodStart || defaultDates.start,
      periodEnd: period?.periodEnd || defaultDates.end,
    },
  });

  const handleSubmit = async (data: PaymentPeriodFormData) => {
    setErrorMessage(null);
    try {
      await onSubmit(data);
    } catch (error) {
      console.error("Error submitting form:", error);
      const errorMsg = error instanceof Error ? error.message : tx("screens.common.erreurLorsDeLEnregistrement");
      
      // Traduire les messages d'erreur en français.
      //
      // Plus de branche « chevauchement » : l'API n'oppose plus de refus quand
      // deux périodes se recouvrent (elle le journalise seulement), et la
      // contrainte d'exclusion en base a été levée par la migration 0112.
      // Traduire une erreur que personne n'émet ferait croire à un garde-fou
      // qui n'existe plus.
      let displayMessage = errorMsg;
      if (errorMsg.includes("must match format") || (errorMsg.includes("format") && errorMsg.includes("date"))) {
        displayMessage = tx("screens.components.payments.paymentPeriodForm.leFormatDeDateEstInvalide");
      } else if (errorMsg.includes("Period start date must be before end date")) {
        displayMessage = tx("screens.components.payments.paymentPeriodForm.laDateDeDebutDoitEtre");
      } else if (errorMsg.includes("Failed to create") || errorMsg.includes("Failed to update")) {
        displayMessage = tx("screens.common.erreurLorsDeLEnregistrementVerifiez");
      }
      
      setErrorMessage(displayMessage);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Error Message - Placed at the top for visibility */}
        {errorMessage && (
          <div 
            className="flex items-start gap-2 p-4 bg-red-50 dark:bg-red-900/20 border-2 border-red-300 dark:border-red-800 rounded-lg shadow-sm"
            role="alert"
            aria-live="polite"
            style={{ display: 'block' }}
          >
            <AlertCircle className="h-5 w-5 text-red-600 dark:text-red-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-800 dark:text-red-200">{tx("screens.common.erreur")}</p>
              <p className="text-sm text-red-700 dark:text-red-300 mt-1">{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Name */}
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.components.payments.paymentPeriodForm.nomDeLaPeriode")}</FormLabel>
              <FormControl>
                <Input 
                  placeholder={tx("screens.components.payments.paymentPeriodForm.exJanvier2024")} 
                  className="bg-background border-border text-foreground"
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* La description a été retirée du formulaire : elle n'apparaissait
            nulle part dans le parcours de paie, et un champ libre que personne
            ne lit invite à consigner des décisions là où elles se perdent.
            La colonne existe toujours en base pour les périodes anciennes. */}

        {/* Dates — obligatoires, cf. schéma ci-dessus */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="periodStart"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.dateDeDebut")}</FormLabel>
                <FormControl>
                  <DatePickerFr
                    value={field.value}
                    onChange={(iso) => {
                      field.onChange(iso);
                      setErrorMessage(null); // Clear error when user changes date
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="periodEnd"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.payments.paymentPeriodForm.dateDeFin")}</FormLabel>
                <FormControl>
                  <DatePickerFr
                    value={field.value}
                    onChange={(iso) => {
                      field.onChange(iso);
                      setErrorMessage(null); // Clear error when user changes date
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Form Actions */}
        <div className="flex gap-4 pt-6 border-t border-border">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-6 py-3 border border-border rounded-lg text-foreground hover:bg-accent transition-all duration-200 font-medium bg-background"
            disabled={isLoading}
          >
            {tx("screens.common.annuler")}
          </button>
          <button
            type="submit"
            className="flex-1 px-6 py-3 bg-gradient-to-r from-orange-500 to-amber-600 text-white rounded-lg hover:from-orange-600 hover:to-amber-700 transition-all duration-200 disabled:opacity-50 font-medium shadow-lg hover:shadow-xl"
            disabled={isLoading}
          >
            {isLoading ? (
              <span className="flex items-center justify-center">
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                {tx("screens.common.enregistrement")}
              </span>
            ) : (
              tx("screens.common.enregistrer")
            )}
          </button>
        </div>
      </form>
    </Form>
  );
}

