"use client";

import { tx } from "@/platform/i18n/tx";
import { useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@ecoledigitale/ui";
import { SearchableSelect } from "@/components/SearchableSelect";
import { Loader2, Save, X } from "lucide-react";
import { useFilieres } from "@/lib/hooks/use-filieres";
import { useCycles } from "@/lib/hooks/use-cycles";
import type { Programme } from "@/lib/hooks/use-programmes";

export interface ClasseFormValues {
  filiereId: string;
  name: string;
  code: string;
  cycleId: string;
}

interface ClasseFormProps {
  classe?: Programme;
  /** Filière pré-sélectionnée à la création (arrivée depuis une filière). */
  defaultFiliereId?: string;
  onSubmit: (data: ClasseFormValues) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

/**
 * Formulaire d'une classe : la filière qu'elle décline, son nom, son code et
 * son cycle.
 */
export function ClasseForm({
  classe,
  defaultFiliereId,
  onSubmit,
  onCancel,
  isLoading = false,
}: ClasseFormProps) {
  const [filiereId, setFiliereId] = useState(classe?.filiereId ?? defaultFiliereId ?? "");
  const [name, setName] = useState(classe?.name ?? "");
  const [code, setCode] = useState(classe?.code ?? "");
  const [cycleId, setCycleId] = useState(classe?.cycleId ?? "");
  const [error, setError] = useState<string | null>(null);

  const { data: filieres = [] } = useFilieres();
  const { data: cyclesData } = useCycles();
  const cycles = cyclesData?.data || [];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCode = code.trim();

    if (!filiereId) {
      setError(tx("screens.components.academic.classeForm.laFiliereEstRequise"));
      return;
    }
    if (!trimmedName) {
      setError(tx("screens.components.academic.classeForm.leNomDeLaClasseEst"));
      return;
    }
    if (!trimmedCode) {
      setError(tx("screens.components.academic.classeForm.leCodeEstRequis"));
      return;
    }
    if (!cycleId) {
      setError(tx("screens.components.academic.classeForm.leCycleEstRequis"));
      return;
    }

    try {
      await onSubmit({ filiereId, name: trimmedName, code: trimmedCode, cycleId });
    } catch (err: any) {
      setError(err?.message ?? tx("screens.components.academic.classeForm.erreurLorsDeLEnregistrementDe"));
    }
  }

  return (
    <Card className="shadow-lg max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>
          {classe ? tx("screens.common.modifierLaClasse") : tx("screens.common.informationsDeLaClasse")}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label>{tx("screens.components.academic.classeForm.cycle")}</Label>
            <SearchableSelect
              value={cycleId}
              onChange={setCycleId}
              placeholder={tx("screens.common.selectionnerUnCycle")}
              searchPlaceholder={tx("screens.common.rechercherUnCycle")}
              options={cycles.map((cycle) => ({ value: cycle.id, label: cycle.name }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label>{tx("screens.common.filiere3")}</Label>
            <SearchableSelect
              value={filiereId}
              onChange={setFiliereId}
              placeholder={tx("screens.common.selectionnerUneFiliere")}
              searchPlaceholder={tx("screens.common.rechercherUneFiliere")}
              options={filieres.map((f) => ({ value: f.id, label: f.name }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="classe-name">{tx("screens.common.nomDeLaClasse2")}</Label>
            <Input
              id="classe-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tx("screens.components.academic.classeForm.exMaster2AuditEtControle")}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="classe-code">{tx("screens.common.code4")}</Label>
            <Input
              id="classe-code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder={tx("screens.components.academic.classeForm.exM2acg")}
              maxLength={20}
              required
            />
          </div>

          {error && (
            <p className="text-sm text-red-600 whitespace-pre-line">{error}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
              <X className="h-4 w-4 mr-2" />
              {tx("screens.common.annuler")}
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Save className="h-4 w-4 mr-2" />
              )}
              {tx("screens.common.enregistrer")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
