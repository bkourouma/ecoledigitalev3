"use client";

import { tx } from "@/platform/i18n/tx";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button, Input, Label, Textarea, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@ecoledigitale/ui";
import { Loader2, Plus, X } from "lucide-react";
import { Classroom, CreateClassroom, UpdateClassroom, ClassroomType, ClassroomStatus } from "@ecoledigitale/contracts";
import { useState } from "react";

const classroomTypeEnum = z.enum(['amphitheatre', 'salle_cours', 'laboratoire', 'salle_informatique', 'atelier', 'bibliotheque', 'salle_reunion', 'autre']);

// Champs communs aux deux variantes du formulaire.
const classroomBaseFields = {
  name: z.string().min(1, tx("screens.common.leNomEstRequis")).max(255),
  code: z.string().min(1, tx("screens.common.leCodeEstRequis")).max(50),
  floor: z.number().int().optional(),
  building: z.string().max(100).optional(),
  description: z.string().optional(),
  equipment: z.array(z.string()).optional(),
  status: z.enum(['disponible', 'occupe', 'maintenance', 'hors_service']).optional(),
  isActive: z.boolean().optional(),
};

// Formulaire complet (édition / création détaillée) : type et capacité requis.
const classroomFormSchema = z.object({
  ...classroomBaseFields,
  type: classroomTypeEnum,
  capacity: z.number().int().positive(tx("screens.components.academic.classroomForm.laCapaciteDoitEtrePositive")),
});

// Formulaire simplifié (création rapide) : seuls le nom et le code sont requis.
// Les autres champs sont masqués et optionnels ; des valeurs par défaut valides
// sont envoyées à la soumission (l'API exige encore type et capacité).
const classroomSimplifiedSchema = z.object({
  ...classroomBaseFields,
  type: classroomTypeEnum.optional(),
  capacity: z.number().int().positive(tx("screens.components.academic.classroomForm.laCapaciteDoitEtrePositive")).optional(),
});

type ClassroomFormData = z.infer<typeof classroomFormSchema>;

interface ClassroomFormProps {
  initialData?: Classroom | null;
  onSubmit: (data: CreateClassroom | UpdateClassroom) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
  /**
   * Mode création rapide : n'affiche que « Nom » et « Code ». Les autres champs
   * sont masqués et non obligatoires (valeurs par défaut envoyées à l'API).
   */
  simplified?: boolean;
}

// i18n-ignore — valeurs enregistrées telles quelles ; leur affichage passe par EQUIPMENT_LABELS.
const equipmentOptions = [
  "Tableau blanc",
  "Tableau noir",
  "Projecteur",
  "Écran de projection",
  "Ordinateur",
  "Système audio",
  "Microphone",
  "Caméra",
  "Climatisation",
  "Chauffage",
  "Prises électriques",
  "Connexion Internet",
  "WiFi",
  "Imprimante",
  "Scanner",
  "Télévision",
  "Lecteur DVD/Blu-ray",
  "Équipement de laboratoire",
  "Outils d'atelier",
  "Mobilier spécialisé"
];

// Les équipements sont ENREGISTRÉS sous leur nom français (donnée) ; seul leur affichage est traduit.
const EQUIPMENT_LABELS: Record<string, string> = {
  get "Tableau blanc"() { return tx("screens.components.academic.classroomForm.tableauBlanc"); },
  get "Tableau noir"() { return tx("screens.components.academic.classroomForm.tableauNoir"); },
  get "Projecteur"() { return tx("screens.components.academic.classroomForm.projecteur"); },
  get "Écran de projection"() { return tx("screens.components.academic.classroomForm.ecranDeProjection"); },
  get "Ordinateur"() { return tx("screens.components.academic.classroomForm.ordinateur"); },
  get "Système audio"() { return tx("screens.components.academic.classroomForm.systemeAudio"); },
  get "Microphone"() { return tx("screens.components.academic.classroomForm.microphone"); },
  get "Caméra"() { return tx("screens.components.academic.classroomForm.camera"); },
  get "Climatisation"() { return tx("screens.components.academic.classroomForm.climatisation"); },
  get "Chauffage"() { return tx("screens.components.academic.classroomForm.chauffage"); },
  get "Prises électriques"() { return tx("screens.components.academic.classroomForm.prisesElectriques"); },
  get "Connexion Internet"() { return tx("screens.components.academic.classroomForm.connexionInternet"); },
  get "WiFi"() { return tx("screens.components.academic.classroomForm.wifi"); },
  get "Imprimante"() { return tx("screens.components.academic.classroomForm.imprimante"); },
  get "Scanner"() { return tx("screens.components.academic.classroomForm.scanner"); },
  get "Télévision"() { return tx("screens.components.academic.classroomForm.television"); },
  get "Lecteur DVD/Blu-ray"() { return tx("screens.components.academic.classroomForm.lecteurDvdBluRay"); },
  get "Équipement de laboratoire"() { return tx("screens.components.academic.classroomForm.equipementDeLaboratoire"); },
  get "Outils d'atelier"() { return tx("screens.components.academic.classroomForm.outilsDAtelier"); },
  get "Mobilier spécialisé"() { return tx("screens.components.academic.classroomForm.mobilierSpecialise"); },
};
const equipmentLabel = (equipment: string): string => EQUIPMENT_LABELS[equipment] ?? equipment;

export function ClassroomForm({ initialData, onSubmit, onCancel, isLoading = false, simplified = false }: ClassroomFormProps) {
  const [selectedEquipment, setSelectedEquipment] = useState<string[]>(initialData?.equipment || []);
  const [newEquipment, setNewEquipment] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ClassroomFormData>({
    resolver: zodResolver(simplified ? classroomSimplifiedSchema : classroomFormSchema),
    defaultValues: {
      name: initialData?.name || "",
      code: initialData?.code || "",
      type: initialData?.type || "salle_cours",
      capacity: initialData?.capacity || 30,
      floor: initialData?.floor || undefined,
      building: initialData?.building || "",
      description: initialData?.description || "",
      equipment: initialData?.equipment || [],
      status: initialData?.status || "disponible",
      isActive: initialData?.isActive !== undefined ? initialData.isActive : true,
    },
  });

  const handleEquipmentToggle = (equipment: string) => {
    const newSelected = selectedEquipment.includes(equipment)
      ? selectedEquipment.filter(e => e !== equipment)
      : [...selectedEquipment, equipment];
    
    setSelectedEquipment(newSelected);
    setValue("equipment", newSelected);
  };

  const handleAddCustomEquipment = () => {
    if (newEquipment.trim() && !selectedEquipment.includes(newEquipment.trim())) {
      const newSelected = [...selectedEquipment, newEquipment.trim()];
      setSelectedEquipment(newSelected);
      setValue("equipment", newSelected);
      setNewEquipment("");
    }
  };

  const handleRemoveEquipment = (equipment: string) => {
    const newSelected = selectedEquipment.filter(e => e !== equipment);
    setSelectedEquipment(newSelected);
    setValue("equipment", newSelected);
  };

  const onFormSubmit = async (data: ClassroomFormData) => {
    try {
      // Build the submission object, ensuring required fields are always present
      const submitData: CreateClassroom | UpdateClassroom = {
        name: data.name,
        code: data.code,
        // Champs requis par l'API : en mode simplifié ils sont masqués, on
        // envoie donc des valeurs par défaut valides.
        type: data.type ?? "salle_cours",
        capacity: data.capacity ?? 30,
        ...(data.floor !== undefined && data.floor !== null && { floor: data.floor }),
        ...(data.building && data.building.trim() && { building: data.building.trim() }),
        ...(data.description && data.description.trim() && { description: data.description.trim() }),
        ...(selectedEquipment.length > 0 && { equipment: selectedEquipment }),
        ...(data.status && { status: data.status }),
        ...(data.isActive !== undefined && { isActive: data.isActive }),
      };

      // Ensure at least the required fields are present
      if (!submitData.name || !submitData.code || !submitData.type || !submitData.capacity) {
        throw new Error(tx("screens.components.academic.classroomForm.lesChampsRequisSontManquants"));
      }

      await onSubmit(submitData);
    } catch (error) {
      console.error("Error submitting form:", error);
      throw error; // Re-throw to let the form handle the error
    }
  };

  return (
    <form onSubmit={handleSubmit(onFormSubmit)} className="space-y-6">
      {/* Basic Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="name">{tx("screens.components.academic.classroomForm.nomDeLaSalle")}</Label>
          <Input
            id="name"
            {...register("name")}
            placeholder={tx("screens.components.academic.classroomForm.exSalleA101")}
            className={errors.name ? "border-red-500" : ""}
          />
          {errors.name && (
            <p className="text-sm text-red-600">{errors.name.message}</p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="code">{tx("screens.common.code4")}</Label>
          <Input
            id="code"
            {...register("code")}
            placeholder={tx("screens.components.academic.classroomForm.exA101")}
            className={errors.code ? "border-red-500" : ""}
          />
          {errors.code && (
            <p className="text-sm text-red-600">{errors.code.message}</p>
          )}
        </div>
      </div>

      {!simplified && (
      <>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="type">{tx("screens.components.academic.classroomForm.typeDeSalle")}</Label>
          <Select
            value={watch("type")}
            onValueChange={(value: ClassroomType) => setValue("type", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder={tx("screens.common.selectionnerUnType")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="salle_cours">{tx("screens.common.salleDeCours")}</SelectItem>
              <SelectItem value="amphitheatre">{tx("screens.common.amphitheatre")}</SelectItem>
              <SelectItem value="laboratoire">{tx("screens.common.laboratoire")}</SelectItem>
              <SelectItem value="salle_informatique">{tx("screens.common.salleInformatique")}</SelectItem>
              <SelectItem value="atelier">{tx("screens.common.atelier")}</SelectItem>
              <SelectItem value="bibliotheque">{tx("screens.common.bibliotheque")}</SelectItem>
              <SelectItem value="salle_reunion">{tx("screens.common.salleDeReunion")}</SelectItem>
              <SelectItem value="autre">{tx("screens.common.autre")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor="capacity">{tx("screens.components.academic.classroomForm.capacite")}</Label>
          <Input
            id="capacity"
            type="number"
            min="1"
            {...register("capacity", { valueAsNumber: true })}
            placeholder="30"
            className={errors.capacity ? "border-red-500" : ""}
          />
          {errors.capacity && (
            <p className="text-sm text-red-600">{errors.capacity.message}</p>
          )}
        </div>
      </div>

      {/* Location Information */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="building">{tx("screens.common.batiment")}</Label>
          <Input
            id="building"
            {...register("building")}
            placeholder={tx("screens.components.academic.classroomForm.exBatimentA")}
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="floor">{tx("screens.components.academic.classroomForm.etage")}</Label>
          <Input
            id="floor"
            type="number"
            {...register("floor", { valueAsNumber: true })}
            placeholder="ex: 1"
          />
        </div>
      </div>

      {/* Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="status">{tx("screens.common.statut")}</Label>
          <Select
            value={watch("status")}
            onValueChange={(value: ClassroomStatus) => setValue("status", value)}
          >
            <SelectTrigger>
              <SelectValue placeholder={tx("screens.common.selectionnerUnStatut")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="disponible">{tx("screens.common.disponible")}</SelectItem>
              <SelectItem value="occupe">{tx("screens.common.occupee")}</SelectItem>
              <SelectItem value="maintenance">{tx("screens.common.enMaintenance")}</SelectItem>
              <SelectItem value="hors_service">{tx("screens.common.horsService")}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2 flex items-end">
          <div className="flex items-center space-x-2">
            <input
              type="checkbox"
              id="isActive"
              checked={watch("isActive")}
              onChange={(e) => setValue("isActive", e.target.checked)}
              className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
            />
            <Label htmlFor="isActive">{tx("screens.components.academic.classroomForm.salleActive")}</Label>
          </div>
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <Label htmlFor="description">{tx("screens.common.description")}</Label>
        <Textarea
          id="description"
          {...register("description")}
          placeholder={tx("screens.components.academic.classroomForm.descriptionDeLaSalle")}
          rows={3}
        />
      </div>

      {/* Equipment */}
      <div className="space-y-4">
        <Label>{tx("screens.components.academic.classroomForm.equipementsDisponibles")}</Label>
        
        {/* Predefined equipment options */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {equipmentOptions.map((equipment) => (
            <div key={equipment} className="flex items-center space-x-2">
              <input
                type="checkbox"
                id={equipment}
                checked={selectedEquipment.includes(equipment)}
                onChange={() => handleEquipmentToggle(equipment)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
              />
              <Label htmlFor={equipment} className="text-sm">
                {equipmentLabel(equipment)}
              </Label>
            </div>
          ))}
        </div>

        {/* Custom equipment input */}
        <div className="flex gap-2">
          <Input
            value={newEquipment}
            onChange={(e) => setNewEquipment(e.target.value)}
            placeholder={tx("screens.components.academic.classroomForm.ajouterUnEquipementPersonnalise")}
            onKeyPress={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleAddCustomEquipment();
              }
            }}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleAddCustomEquipment}
            disabled={!newEquipment.trim()}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>

        {/* Selected equipment display */}
        {selectedEquipment.length > 0 && (
          <div className="space-y-2">
            <Label className="text-sm font-medium">{tx("screens.components.academic.classroomForm.equipementsSelectionnes")}</Label>
            <div className="flex flex-wrap gap-2">
              {selectedEquipment.map((equipment) => (
                <div
                  key={equipment}
                  className="flex items-center gap-1 bg-blue-100 text-blue-800 px-2 py-1 rounded-md text-sm"
                >
                  <span>{equipmentLabel(equipment)}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveEquipment(equipment)}
                    className="hover:bg-blue-200 rounded-full p-0.5"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      </>
      )}

      {/* Form Actions */}
      <div className="flex justify-end gap-3 pt-6 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>
          {tx("screens.common.annuler")}
        </Button>
        <Button type="submit" disabled={isLoading} className="bg-teal-600 hover:bg-teal-700">
          {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {initialData ? tx("screens.common.mettreAJour") : tx("screens.common.creer")}
        </Button>
      </div>
    </form>
  );
}
