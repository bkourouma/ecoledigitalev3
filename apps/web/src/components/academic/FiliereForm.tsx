"use client";

import { tx } from "@/platform/i18n/tx";
import { useMemo, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
} from "@ecoledigitale/ui";
import { Loader2, Save, X } from "lucide-react";
import { useFilieres, type Filiere } from "@/lib/hooks/use-filieres";

interface FiliereFormProps {
  filiere?: Filiere;
  onSubmit: (data: { name: string; domaine: string | null }) => Promise<void>;
  onCancel: () => void;
  isLoading?: boolean;
}

/**
 * Formulaire d'une filière : nom et domaine. Le cycle et le code appartiennent
 * à la classe, pas à la filière.
 */
export function FiliereForm({
  filiere,
  onSubmit,
  onCancel,
  isLoading = false,
}: FiliereFormProps) {
  const [name, setName] = useState(filiere?.name ?? "");
  const [domaine, setDomaine] = useState(filiere?.domaine ?? "");
  const [error, setError] = useState<string | null>(null);

  const { data: filieres = [] } = useFilieres();

  // Les domaines déjà saisis servent de suggestions ; le champ reste libre.
  const domaines = useMemo(() => {
    const set = new Set<string>();
    filieres.forEach((f) => {
      if (f.domaine) set.add(f.domaine);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "fr"));
  }, [filieres]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError(tx("screens.components.academic.filiereForm.leNomDeLaFiliereEst"));
      return;
    }

    try {
      await onSubmit({ name: trimmedName, domaine: domaine.trim() || null });
    } catch (err: any) {
      setError(err?.message ?? tx("screens.components.academic.filiereForm.erreurLorsDeLEnregistrementDe"));
    }
  }

  return (
    <Card className="shadow-lg max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>
          {filiere ? tx("screens.common.modifierLaFiliere") : tx("screens.common.informationsDeLaFiliere")}
        </CardTitle>
        <CardDescription>
          {tx("screens.components.academic.filiereForm.leDomaineDEtudeIndependantDu")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="filiere-name">{tx("screens.components.academic.filiereForm.nomDeLaFiliere")}</Label>
            <Input
              id="filiere-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={tx("screens.components.academic.filiereForm.exAuditEtControleDeGestion")}
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="filiere-domaine">{tx("screens.common.domaineOptionnel")}</Label>
            <Input
              id="filiere-domaine"
              list="domaines-existants"
              value={domaine}
              onChange={(e) => setDomaine(e.target.value)}
              placeholder={tx("screens.common.exSciencesDeGestionDesEntreprises")}
            />
            <datalist id="domaines-existants">
              {domaines.map((d) => (
                <option key={d} value={d} />
              ))}
            </datalist>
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
