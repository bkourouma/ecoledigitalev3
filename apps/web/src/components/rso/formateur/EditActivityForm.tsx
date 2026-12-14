"use client";

import { tx } from "@/platform/i18n/tx";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  Button,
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
  Textarea,
  Alert,
  AlertDescription,
} from "@ecoledigitale/ui";
import { Loader2 } from "lucide-react";
import toast from "react-hot-toast";
import { updateRSOActivity, getRSOActivityTypes, RSOActivity } from "@/lib/rso/activities";
import { RSOInstallation } from "@/lib/rso/installations";

// Schema de validation pour activité
const activityFormSchema = z.object({
  installationId: z.number().min(1, tx("screens.common.lInstallationEstRequise")).optional(),
  type: z.string().min(1, tx("screens.common.leTypeDActiviteEstRequis")).optional(),
  titre: z.string().min(1, tx("screens.common.leTitreEstRequis")).max(255, tx("screens.common.leTitreEstTropLong")).optional(),
  description: z.string().optional(),
  dateActivite: z.string().min(1, tx("screens.common.laDateDeLActiviteEst")).optional(),
  statut: z.enum(["planifie", "en_cours", "termine", "annule"]).optional(),
});

type ActivityFormData = z.infer<typeof activityFormSchema>;

interface EditActivityFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
  activity: RSOActivity | null;
  installations: RSOInstallation[];
}

export function EditActivityForm({
  open,
  onOpenChange,
  onSuccess,
  activity,
  installations,
}: EditActivityFormProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activityTypes, setActivityTypes] = useState<string[]>([]);
  const [loadingTypes, setLoadingTypes] = useState(true);

  const form = useForm<ActivityFormData>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: {
      installationId: undefined,
      type: "",
      titre: "",
      description: "",
      dateActivite: "",
      statut: "planifie",
    },
  });

  // Load activity types and populate form when activity changes
  useEffect(() => {
    const loadTypes = async () => {
      try {
        setLoadingTypes(true);
        const types = await getRSOActivityTypes();
        setActivityTypes(types);
      } catch (error: any) {
        console.error("Error loading activity types:", error);
        toast.error(tx("screens.common.erreurLorsDuChargementDesTypes"));
      } finally {
        setLoadingTypes(false);
      }
    };
    loadTypes();
  }, []);

  // Populate form when activity is provided
  useEffect(() => {
    if (activity && open) {
      const dateActivite = new Date(activity.dateActivite);
      const localDateTime = new Date(dateActivite.getTime() - dateActivite.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 16);

      form.reset({
        installationId: activity.installationId,
        type: activity.type,
        titre: activity.titre,
        description: activity.description || "",
        dateActivite: localDateTime,
        statut: activity.statut as "planifie" | "en_cours" | "termine" | "annule",
      });
    }
  }, [activity, open, form]);

  const onSubmit = async (data: ActivityFormData) => {
    if (!activity) return;

    try {
      setLoading(true);
      setError(null);

      const updateData: any = {};
      if (data.installationId !== undefined) updateData.installationId = data.installationId;
      if (data.type !== undefined) updateData.type = data.type;
      if (data.titre !== undefined) updateData.titre = data.titre;
      if (data.description !== undefined) updateData.description = data.description;
      if (data.dateActivite !== undefined) {
        updateData.dateActivite = new Date(data.dateActivite).toISOString();
      }
      if (data.statut !== undefined) updateData.statut = data.statut;

      await updateRSOActivity(activity.id, updateData);

      toast.success(tx("screens.components.rso.formateur.editActivityForm.activiteModifieeAvecSucces"));
      form.reset();
      onOpenChange(false);
      onSuccess();
    } catch (error: any) {
      console.error("Error updating activity:", error);
      setError(error.message || tx("screens.components.rso.formateur.editActivityForm.erreurLorsDeLaModificationDe"));
      toast.error(error.message || tx("screens.components.rso.formateur.editActivityForm.erreurLorsDeLaModificationDe"));
    } finally {
      setLoading(false);
    }
  };

  if (!activity) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{tx("screens.components.rso.formateur.editActivityForm.modifierLActivite")}</DialogTitle>
          <DialogDescription>
            {tx("screens.components.rso.formateur.editActivityForm.modifiezLesInformationsDeLActivite")}
          </DialogDescription>
        </DialogHeader>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField
              control={form.control}
              name="installationId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.common.installation")}</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(parseInt(value, 10))}
                    value={field.value?.toString()}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={tx("screens.common.selectionnerUneInstallation")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {installations.map((installation) => (
                        <SelectItem
                          key={installation.id}
                          value={installation.id.toString()}
                        >
                          {installation.nom} ({installation.code})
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
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.components.rso.formateur.editActivityForm.typeDActivite")}</FormLabel>
                  {loadingTypes ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span className="text-sm text-muted-foreground">
                        {tx("screens.common.chargementDesTypes")}
                      </span>
                    </div>
                  ) : (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder={tx("screens.common.selectionnerUnType")} />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {activityTypes.map((type) => (
                          <SelectItem key={type} value={type}>
                            {type.charAt(0).toUpperCase() + type.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="titre"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.common.titre2")}</FormLabel>
                  <FormControl>
                    <Input {...field} placeholder={tx("screens.common.titreDeLActivite")} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dateActivite"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.components.rso.formateur.editActivityForm.dateDeLActivite")}</FormLabel>
                  <FormControl>
                    <Input
                      type="datetime-local"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="statut"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.common.statut")}</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    value={field.value || "planifie"}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={tx("screens.common.selectionnerUnStatut")} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="planifie">{tx("screens.common.planifie")}</SelectItem>
                      <SelectItem value="en_cours">{tx("screens.common.enCours")}</SelectItem>
                      <SelectItem value="termine">{tx("screens.common.termine")}</SelectItem>
                      <SelectItem value="annule">{tx("screens.common.annule")}</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.common.description")}</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder={tx("screens.common.descriptionDetailleeDeLActivite")}
                      rows={4}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-2 pt-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                disabled={loading}
              >
                {tx("screens.common.annuler")}
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {tx("screens.common.modification")}
                  </>
                ) : (
                  tx("screens.common.enregistrerLesModifications")
                )}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}

