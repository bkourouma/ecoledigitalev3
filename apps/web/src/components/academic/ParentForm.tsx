"use client";

import { tx } from "@/platform/i18n/tx";
import { useEffect } from "react";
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
  Button,
} from "@ecoledigitale/ui";
import { Parent, CreateParentData, UpdateParentData } from "@/lib/hooks/use-parents";
import { Loader2 } from "lucide-react";

const parentFormSchema = z.object({
  firstName: z.string().min(1, tx("screens.common.lePrenomEstRequis")).max(100, tx("screens.components.academic.parentForm.lePrenomEstTropLong")),
  lastName: z.string().min(1, tx("screens.common.leNomEstRequis")).max(100, tx("screens.common.leNomEstTropLong")),
  email: z.string().email("Email invalide").min(1, tx("screens.common.lEmailEstRequis")),
  phone: z.string().optional(),
  password: z.string().optional().refine(
    (val) => !val || val.length >= 6,
    tx("screens.components.academic.parentForm.leMotDePasseDoitContenir")
  ),
});

type ParentFormData = z.infer<typeof parentFormSchema>;

interface ParentFormProps {
  parent?: Parent;
  onSubmit: (data: CreateParentData | UpdateParentData) => Promise<void>;
  onCancel?: () => void;
  isLoading?: boolean;
}

export function ParentForm({ parent, onSubmit, onCancel, isLoading = false }: ParentFormProps) {
  const form = useForm<ParentFormData>({
    resolver: zodResolver(parentFormSchema),
    defaultValues: {
      firstName: parent?.firstName || "",
      lastName: parent?.lastName || "",
      email: parent?.email || "",
      phone: "",
      password: "",
    },
  });

  // Update form when parent data changes
  useEffect(() => {
    if (parent) {
      form.reset({
        firstName: parent.firstName || "",
        lastName: parent.lastName || "",
        email: parent.email || "",
        phone: "",
        password: "",
      });
    }
  }, [parent, form]);

  const handleSubmit = async (data: ParentFormData) => {
    try {
      console.log("[ParentForm] Submitting form data:", data);
      if (parent) {
        // Update: exclude password if not provided
        const updateData: UpdateParentData = {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          ...(data.phone && { phone: data.phone }),
        };
        console.log("[ParentForm] Update data:", updateData);
        await onSubmit(updateData);
      } else {
        // Create: password is required
        if (!data.password) {
          form.setError("password", { message: tx("screens.components.academic.parentForm.leMotDePasseEstRequis") });
          return;
        }
        const createData: CreateParentData = {
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email,
          password: data.password,
          ...(data.phone && { phone: data.phone }),
        };
        console.log("[ParentForm] Create data:", createData);
        await onSubmit(createData);
      }
    } catch (error) {
      console.error("[ParentForm] Error submitting form:", error);
      // Re-throw to let the parent component handle it
      throw error;
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="firstName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.prenom2")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.components.academic.parentForm.exJean")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="lastName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.nom2")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.components.academic.parentForm.exDupont")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="email"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <FormControl>
                <Input type="email" placeholder={tx("screens.components.academic.parentForm.exJeanDupontExampleCom")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="phone"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.components.academic.parentForm.telephoneOptionnel")}</FormLabel>
              <FormControl>
                  <Input type="tel" placeholder={tx("screens.components.academic.parentForm.ex22507071234")} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {!parent && (
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.motDePasse")}</FormLabel>
                <FormControl>
                  <Input type="password" placeholder={tx("screens.components.academic.parentForm.minimum6Caracteres")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="flex justify-end gap-3 pt-4">
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              onClick={onCancel}
              disabled={isLoading}
            >
              {tx("screens.common.annuler")}
            </Button>
          )}
          <Button
            type="submit"
            disabled={isLoading}
            className="bg-gradient-to-r from-rose-500 to-pink-600 hover:from-rose-600 hover:to-pink-700 text-white"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                {parent ? tx("screens.common.modification") : tx("screens.common.creation")}
              </>
            ) : (
              parent ? tx("screens.common.modifier") : tx("screens.common.creer")
            )}
          </Button>
        </div>
      </form>
    </Form>
  );
}
