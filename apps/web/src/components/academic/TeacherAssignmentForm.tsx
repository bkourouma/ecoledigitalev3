"use client";

import { tx } from "@/platform/i18n/tx";
import { formatLocale } from "@/platform/i18n/format-locale";
import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Form,
  FormControl,
  FormField,
  FormDescription,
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
import { TeacherAssignment, CreateAssignmentInput } from "@/lib/hooks/use-teacher-assignments";
import { useTeachers } from "@/lib/hooks/use-teachers";
import { useClasses, useClassCourses, useClass } from "@/lib/hooks/use-classes";
import { useActiveAcademicYear } from "@/lib/hooks/use-academic-years";
import DatePickerFr from "@/components/DatePickerFr";

const teacherAssignmentFormSchema = z
  .object({
    classId: z.string().min(1, tx("screens.common.laClasseEstRequise")),
    courseId: z.string().min(1, tx("screens.common.leCoursEstRequis")),
    teacherId: z.string().min(1, tx("screens.components.academic.teacherAssignmentForm.lEnseignantEstRequis")),
    contractType: z.enum(["salarie", "vacataire"], {
      required_error: tx("screens.components.academic.teacherAssignmentForm.leTypeDeContratEstRequis"),
    }),
    datebut: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
    datefin: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, tx("screens.common.formatDeDateInvalideYyyyMm")),
    courseAmount: z.number().min(0, tx("screens.components.academic.teacherAssignmentForm.leMontantDoitEtrePositif")).optional().or(z.literal("")),
    status: z.enum(["active", "paused", "ended", "cancelled"]).optional(),
  })
  .refine((data) => data.datefin >= data.datebut, {
    message: tx("screens.components.academic.teacherAssignmentForm.laDateDeFinDoitEtre"),
    path: ["datefin"],
  });

type TeacherAssignmentFormData = z.infer<typeof teacherAssignmentFormSchema>;

interface TeacherAssignmentFormProps {
  assignment?: TeacherAssignment;
  onSubmit: (data: CreateAssignmentInput) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  isEdit?: boolean;
}

export function TeacherAssignmentForm({ 
  assignment, 
  onSubmit, 
  onCancel, 
  isLoading = false,
  isEdit = false 
}: TeacherAssignmentFormProps) {
  const { data: teachersData } = useTeachers({});
  const { data: activeAcademicYearData } = useActiveAcademicYear();
  const activeAcademicYearId = activeAcademicYearData?.data?.id;
  const { data: classesData } = useClasses({
    includeDetails: false,
    academicYearId: activeAcademicYearId || undefined,
  });
  const teachers = teachersData?.data || [];
  const classes = classesData?.data || [];

  const [selectedClassId, setSelectedClassId] = useState<string>(assignment?.classId || "");
  const { data: classCoursesData } = useClassCourses(selectedClassId);
  const { data: selectedClassDetail, isLoading: isClassDetailLoading } = useClass(
    selectedClassId,
    false
  );
  const availableCourses = classCoursesData?.data || [];

  const ayBounds = useMemo(() => {
    const ay = selectedClassDetail?.data?.academicYear;
    const start = ay?.startDate || undefined;
    const end = ay?.endDate || undefined;
    if (!start || !end) return { min: undefined as string | undefined, max: undefined as string | undefined };
    return { min: start, max: end };
  }, [selectedClassDetail]);

  const form = useForm<TeacherAssignmentFormData>({
    resolver: zodResolver(teacherAssignmentFormSchema),
    defaultValues: {
      classId: assignment?.classId || "",
      courseId: assignment?.courseId || "",
      teacherId: assignment?.teacherId || "",
      contractType: assignment?.contractType || "salarie",
      datebut: assignment?.datebut ? assignment.datebut.slice(0, 10) : "",
      datefin: assignment?.datefin ? assignment.datefin.slice(0, 10) : "",
      courseAmount: assignment?.courseAmount || undefined,
      status: assignment?.status || "active",
    },
  });

  // Update form when assignment changes (for edit mode)
  useEffect(() => {
    if (isEdit && assignment) {
      form.reset({
        classId: assignment.classId || "",
        courseId: assignment.courseId || "",
        teacherId: assignment.teacherId || "",
        contractType: assignment.contractType || "salarie",
        datebut: assignment.datebut ? assignment.datebut.slice(0, 10) : "",
        datefin: assignment.datefin ? assignment.datefin.slice(0, 10) : "",
        courseAmount: assignment.courseAmount || undefined,
        status: assignment.status || "active",
      }, {
        keepDefaultValues: false,
      });
      setSelectedClassId(assignment.classId || "");
    }
  }, [isEdit, assignment, form]);

  const watchedClassId = form.watch("classId");
  const watchedContractType = form.watch("contractType");

  useEffect(() => {
    setSelectedClassId(watchedClassId || "");
    if (watchedClassId !== assignment?.classId) {
      form.setValue("courseId", "");
    }
  }, [watchedClassId, assignment, form]);

  // Cadrer les dates sur l'année académique de la classe (évite 400 "Out of Bounds" côté API)
  useEffect(() => {
    const lo = ayBounds.min;
    const hi = ayBounds.max;
    if (!lo || !hi) return;

    const clamp = (iso: string) => {
      if (iso < lo) return lo;
      if (iso > hi) return hi;
      return iso;
    };

    const prevDb = form.getValues("datebut");
    const prevDf = form.getValues("datefin");
    let db = prevDb;
    let df = prevDf;
    if (db) db = clamp(db);
    if (df) df = clamp(df);
    if (db && df && db > df) df = db;

    if (db !== prevDb) form.setValue("datebut", db);
    if (df !== prevDf) form.setValue("datefin", df);
  }, [ayBounds.min, ayBounds.max, selectedClassId, form]);

  const handleSubmit = async (data: TeacherAssignmentFormData) => {
    try {
      const lo = ayBounds.min;
      const hi = ayBounds.max;
      if (lo && hi) {
        if (data.datebut < lo || data.datebut > hi) {
          form.setError("datebut", {
            type: "manual",
            message: tx("screens.components.academic.teacherAssignmentForm.laDateDoitEtreEntreEt", { value: new Date(lo + "T12:00:00").toLocaleDateString(formatLocale()), value2: new Date(hi + "T12:00:00").toLocaleDateString(formatLocale()) }),
          });
          return;
        }
        if (data.datefin < lo || data.datefin > hi) {
          form.setError("datefin", {
            type: "manual",
            message: tx("screens.components.academic.teacherAssignmentForm.laDateDoitEtreEntreEt2", { value: new Date(lo + "T12:00:00").toLocaleDateString(formatLocale()), value2: new Date(hi + "T12:00:00").toLocaleDateString(formatLocale()) }),
          });
          return;
        }
      }

      const cleanData: CreateAssignmentInput = {
        classId: data.classId,
        courseId: data.courseId,
        teacherId: data.teacherId,
        contractType: data.contractType,
        datebut: data.datebut,
        datefin: data.datefin,
        courseAmount: data.courseAmount || undefined,
        status: data.status || "active",
      };
      await onSubmit(cleanData);
    } catch (error) {
      console.error("Error submitting form:", error);
      alert(tx("screens.common.erreurLorsDeLEnregistrementVerifiez"));
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <FormField
            control={form.control}
            name="classId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.classe2")}</FormLabel>
                <Select onValueChange={(value) => {
                  field.onChange(value);
                  setSelectedClassId(value);
                  form.setValue("courseId", "");
                }} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnerUneClasse")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    {classes.length > 0 ? (
                      classes.map((cls: any) => (
                        <SelectItem key={cls.id} value={cls.id}>
                          {cls.name} ({cls.code})
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-class" disabled>
                        {tx("screens.common.aucuneClasseDisponible")}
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
            name="courseId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.cours3")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value} disabled={!selectedClassId}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={selectedClassId ? tx("screens.common.selectionnerUnCours") : tx("screens.common.selectionnezDAbordUneClasse")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    {availableCourses.length > 0 ? (
                      availableCourses.map((course: any) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name} ({course.code})
                        </SelectItem>
                      ))
                    ) : (
                      <SelectItem value="no-course" disabled>
                        {selectedClassId ? tx("screens.common.aucunCoursDisponible") : tx("screens.common.selectionnezDAbordUneClasse")}
                      </SelectItem>
                    )}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="teacherId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.common.enseignant3")}</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnEnseignant")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                  {teachers.length > 0 ? (
                    teachers.map((teacher: any) => (
                      <SelectItem key={teacher.id} value={teacher.id}>
                        {teacher.firstName} {teacher.lastName}
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="no-teacher" disabled>
                      {tx("screens.common.aucunEnseignantDisponible")}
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
          name="contractType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{tx("screens.common.typeDeContrat")}</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={tx("screens.common.selectionnerUnType")} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                  <SelectItem value="salarie">{tx("screens.common.salarie")}</SelectItem>
                  <SelectItem value="vacataire">{tx("screens.common.vacataire")}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-2">
          {ayBounds.min && ayBounds.max && (
            <FormDescription className="text-sm">
              {tx("screens.components.academic.teacherAssignmentForm.periodeAutoriseePourCetteClasseAnnee")}{" "}
              {new Date(ayBounds.min + "T12:00:00").toLocaleDateString(formatLocale())} —{" "}
              {new Date(ayBounds.max + "T12:00:00").toLocaleDateString(formatLocale())}
            </FormDescription>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
              control={form.control}
              name="datebut"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.components.academic.teacherAssignmentForm.dateDebut")}</FormLabel>
                  <FormControl>
                    <DatePickerFr
                      value={field.value}
                      onChange={(iso) => field.onChange(iso)}
                      min={ayBounds.min}
                      max={ayBounds.max}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="datefin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{tx("screens.components.academic.teacherAssignmentForm.dateFin")}</FormLabel>
                  <FormControl>
                    <DatePickerFr
                      value={field.value}
                      onChange={(iso) => field.onChange(iso)}
                      min={ayBounds.min}
                      max={ayBounds.max}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        </div>

        {watchedContractType === "vacataire" && (
          <FormField
            control={form.control}
            name="courseAmount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.components.academic.teacherAssignmentForm.montantTotalDuCoursFcfa")}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min="0"
                    placeholder={tx("screens.components.academic.teacherAssignmentForm.ex250000")}
                    {...field}
                    value={field.value || ""}
                    onChange={(e) => {
                      const value = e.target.value;
                      field.onChange(value === "" ? undefined : parseFloat(value));
                    }}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {isEdit && (
          <FormField
            control={form.control}
            name="status"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{tx("screens.common.statut")}</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={tx("screens.common.selectionnerUnStatut")} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent side="bottom" sideOffset={4} position="item-aligned">
                    <SelectItem value="active">{tx("screens.common.actif")}</SelectItem>
                    <SelectItem value="paused">{tx("screens.common.enPause")}</SelectItem>
                    <SelectItem value="ended">{tx("screens.common.termine")}</SelectItem>
                    <SelectItem value="cancelled">{tx("screens.common.annule")}</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* Actions */}
        <div className="flex justify-end gap-4 pt-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50"
          >
            {tx("screens.common.annuler")}
          </button>
          <button
            type="submit"
            disabled={isLoading || (!!selectedClassId && isClassDetailLoading)}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 border border-transparent rounded-md hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-red-500 disabled:opacity-50 flex items-center gap-2"
          >
            {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
            {isEdit ? tx("screens.common.modifier") : tx("screens.common.creer")}
          </button>
        </div>
      </form>
    </Form>
  );
}

