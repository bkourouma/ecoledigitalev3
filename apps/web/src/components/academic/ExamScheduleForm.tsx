"use client";

import { tx } from "@/platform/i18n/tx";
import { useState, useEffect } from "react";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ecoledigitale/ui";
import { Loader2 } from "lucide-react";
import { ExamSchedule, CreateExamSchedule, UpdateExamSchedule } from "@/lib/hooks/use-exam-schedules";
import { useAcademicYears } from "@/lib/hooks/use-academic-years";
import { useCourses } from "@/lib/hooks/use-courses";

const examScheduleFormSchema = z.object({
  courseId: z.string().min(1, tx("screens.common.leCoursEstRequis")),
  academicYearId: z.string().min(1, tx("screens.common.lAnneeAcademiqueEstRequise")),
  name: z.string().min(1, tx("screens.components.academic.examScheduleForm.leNomDeLExamenEst")).max(255, tx("screens.common.leNomEstTropLong")),
  type: z.enum(['midterm', 'final', 'quiz', 'assignment', 'other'], {
    required_error: tx("screens.components.academic.examScheduleForm.leTypeDExamenEstRequis"),
  }),
  examDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
  examTime: z.string().regex(/^\d{2}:\d{2}$/, "Format d'heure invalide (HH:MM)").optional().or(z.literal('')),
  duration: z.number().int().min(1, tx("screens.common.laDureeDoitEtreSuperieureA")).optional().or(z.literal('')),
  location: z.string().max(255, tx("screens.components.academic.examScheduleForm.leLieuEstTropLong")).optional(),
});

type ExamScheduleFormData = z.infer<typeof examScheduleFormSchema>;

interface ExamScheduleFormProps {
  examSchedule?: ExamSchedule;
  onSubmit: (data: ExamScheduleFormData) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  isEdit?: boolean;
}

export function ExamScheduleForm({ 
  examSchedule, 
  onSubmit, 
  onCancel, 
  isLoading = false,
  isEdit = false 
}: ExamScheduleFormProps) {
  const { data: academicYearsData } = useAcademicYears();
  const { data: coursesData } = useCourses({ status: 'active' });
  const academicYears = academicYearsData?.data || [];
  const courses = coursesData?.data || [];

  const form = useForm<ExamScheduleFormData>({
    resolver: zodResolver(examScheduleFormSchema),
    defaultValues: {
      courseId: examSchedule?.courseId || "",
      academicYearId: examSchedule?.academicYearId || "",
      name: examSchedule?.name || "",
      type: examSchedule?.type || "other",
      examDate: examSchedule?.examDate ? examSchedule.examDate.slice(0, 10) : "",
      examTime: examSchedule?.examTime || "",
      duration: examSchedule?.duration || undefined,
      location: examSchedule?.location || "",
    },
  });

  // Update form when examSchedule changes (for edit mode)
  useEffect(() => {
    if (isEdit && examSchedule) {
      form.reset({
        courseId: examSchedule.courseId || "",
        academicYearId: examSchedule.academicYearId || "",
        name: examSchedule.name || "",
        type: examSchedule.type || "other",
        examDate: examSchedule.examDate ? examSchedule.examDate.slice(0, 10) : "",
        examTime: examSchedule.examTime || "",
        duration: examSchedule.duration || undefined,
        location: examSchedule.location || "",
      }, {
        keepDefaultValues: false,
      });
    }
  }, [isEdit, examSchedule, form]);

  const handleSubmit = async (data: ExamScheduleFormData) => {
    try {
      await onSubmit(data);
    } catch (error) {
      console.error("Error submitting form:", error);
      alert(tx("screens.common.erreurLorsDeLEnregistrementVerifiez"));
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Course and Academic Year */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="courseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.cours3")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnerUnCours")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    {courses.length > 0 ? (
                      courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-course" disabled>
                        {tx("screens.common.aucunCoursDisponible")}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="academicYearId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.anneeAcademique3")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnerUneAnneeAcademique")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    {academicYears.length > 0 ? (
                      academicYears.map((year) => (
                        <SelectItem key={year.id} value={year.id}>
                          {year.name}
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-year" disabled>
                        {tx("screens.common.aucuneAnneeAcademiqueDisponible")}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Name and Type */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.nomDeLExamen")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.components.academic.examScheduleForm.exExamenFinalDeMathematiques")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.typeDExamen")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnerUnType")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    <SelectItem value="midterm">{tx("screens.common.controleIntermediaire")}</SelectItem>
                    <SelectItem value="final">{tx("screens.common.examenFinal")}</SelectItem>
                    <SelectItem value="quiz">{tx("screens.common.quiz")}</SelectItem>
                    <SelectItem value="assignment">{tx("screens.common.devoir")}</SelectItem>
                    <SelectItem value="other">{tx("screens.common.autre")}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Date and Time */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="examDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.dateDeLExamen")}</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="examTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.heureOptionnel")}</FormLabel>
                <FormControl>
                  <Input type="time" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Duration and Location */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="duration"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.dureeEnMinutesOptionnel")}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="1"
                    placeholder={tx("screens.common.ex120")}
                    {...field}
                    value={field.value || ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      field.onChange(value === "" ? undefined : parseInt(value, 10));
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.examScheduleForm.lieuOptionnel")}</FormLabel>
                <FormControl>
                  <Input placeholder={tx("screens.components.academic.examScheduleForm.exSalleA101")} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-4 pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50"
          >
            {tx("screens.common.annuler")}
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-white bg-emerald-600 border border-transparent rounded-md hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 disabled:opacity-50 flex items-center gap-2"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? tx("screens.common.modifier") : tx("screens.common.creer")}
          </button>
        </div>
      </form>
    </Form>
  );
}

