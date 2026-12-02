'use client';

import { getOrganizationSettings } from "@/api/organizationSettings/organizationSettingsService";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { DecisionType } from "@/model/decision/Decision";
import { categorieDemandeur, Demande } from "@/model/demande/Demande";
import { useEffect, useState } from "react";
import { categorieTypes } from "../data/data";
import {
  SEUIL_NECESSITEUX_DEFAUT,
  SEUIL_PAUVRE_DEFAUT,
  SuggestionCategorie,
  suggererCategorie,
} from "../utils/suggerer-categorie";

interface DecisionSheetProps {
  type: DecisionType | null;
  demande: Demande;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: { type: DecisionType; motivation: string; categorieDemandeur?: categorieDemandeur }) => Promise<void>;
}

const DECISION_LABELS: Record<DecisionType, { title: string; description: string }> = {
  Approbation: {
    title: "Approuver la demande",
    description: "Cette decision sera consignee dans l'onglet Comite. Vous pourrez ensuite ajouter une ou plusieurs aides.",
  },
  Refus: {
    title: "Rejeter la demande",
    description: "Cette decision sera consignee dans l'onglet Comite. La categorie du demandeur passera a « Aucune ».",
  },
  Ajournement: {
    title: "Ajourner la demande",
    description: "La demande repart au statut Pre-comite, en attente d'une nouvelle presentation au comite.",
  },
};

export function DecisionSheet({ type, demande, onOpenChange, onSubmit }: DecisionSheetProps) {
  const [motivation, setMotivation] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [suggestion, setSuggestion] = useState<SuggestionCategorie | null>(null);
  const [categorie, setCategorie] = useState<categorieDemandeur | "">("");

  const isApprobation = type === "Approbation";

  useEffect(() => {
    if (type) {
      setMotivation("");
    }
  }, [type]);

  // A l'ouverture d'une approbation : propose une categorie selon le reste a
  // vivre et les seuils des parametres (seuils par defaut si illisibles).
  useEffect(() => {
    if (!isApprobation) return;
    let cancelled = false;
    setSuggestion(null);
    setCategorie("");
    (async () => {
      let seuils = {
        seuilPauvreParJourParPersonne: SEUIL_PAUVRE_DEFAUT,
        seuilNecessiteuxParJourParPersonne: SEUIL_NECESSITEUX_DEFAUT,
      };
      try {
        const settings = await getOrganizationSettings();
        seuils = {
          seuilPauvreParJourParPersonne: settings.seuilPauvreParJourParPersonne ?? SEUIL_PAUVRE_DEFAUT,
          seuilNecessiteuxParJourParPersonne: settings.seuilNecessiteuxParJourParPersonne ?? SEUIL_NECESSITEUX_DEFAUT,
        };
      } catch {
        // seuils par defaut
      }
      if (cancelled) return;
      const s = suggererCategorie(demande, seuils);
      setSuggestion(s);
      setCategorie(s.categorie ?? "");
    })();
    return () => {
      cancelled = true;
    };
    // Recalcule seulement a l'ouverture (ou si on change de demande) : un
    // rafraichissement de la demande ne doit pas ecraser le choix en cours.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isApprobation, demande?.id]);

  const categorieManquante = isApprobation && !categorie;

  const handleSubmit = async () => {
    if (!type || !motivation.trim() || categorieManquante) return;
    setIsSubmitting(true);
    try {
      await onSubmit({
        type,
        motivation,
        ...(isApprobation && categorie ? { categorieDemandeur: categorie } : {}),
      });
      onOpenChange(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const labels = type ? DECISION_LABELS[type] : null;
  const libelleSuggestion = suggestion?.categorie
    ? categorieTypes.find((c) => c.value === suggestion.categorie)?.label
    : null;

  return (
    <Sheet open={!!type} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="space-y-4 p-6">
        <SheetHeader>
          <SheetTitle>{labels?.title}</SheetTitle>
          <SheetDescription>{labels?.description}</SheetDescription>
        </SheetHeader>

        {isApprobation && (
          <div className="space-y-2 rounded-md border p-3">
            <Label htmlFor="categorieDemandeur">Catégorie du demandeur</Label>
            {suggestion ? (
              <p className="text-sm text-muted-foreground">
                {libelleSuggestion ? (
                  <>
                    Catégorie proposée : <strong>{libelleSuggestion}</strong>. {suggestion.raison}
                  </>
                ) : (
                  suggestion.raison
                )}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">Calcul de la catégorie proposée...</p>
            )}
            <Select value={categorie} onValueChange={(v) => setCategorie(v as categorieDemandeur)}>
              <SelectTrigger id="categorieDemandeur">
                <SelectValue placeholder="Choisir une catégorie" />
              </SelectTrigger>
              <SelectContent>
                {categorieTypes.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                    {c.value === suggestion?.categorie ? " (proposée)" : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-4">
          <Textarea
            placeholder="Motivation de la decision"
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            rows={10}
          />
        </div>

        <SheetFooter className="pt-4">
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !motivation.trim() || categorieManquante}
            className="w-full"
          >
            {isSubmitting ? "Enregistrement..." : "Confirmer"}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
