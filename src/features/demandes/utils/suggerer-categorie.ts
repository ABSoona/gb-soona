import { categorieDemandeur } from '@/model/demande/Demande'

// Seuils par defaut, utilises si les parametres ne peuvent pas etre lus.
// Doivent rester alignes sur DEFAULT_ORGANIZATION_SETTINGS cote back.
export const SEUIL_PAUVRE_DEFAUT = 4
export const SEUIL_NECESSITEUX_DEFAUT = 7

export interface SeuilsCategorie {
  seuilPauvreParJourParPersonne: number
  seuilNecessiteuxParJourParPersonne: number
}

interface DemandeFinances {
  revenus?: number | null
  revenusConjoint?: number | null
  apl?: number | null
  loyer?: number | null
  facturesEnergie?: number | null
  autresCharges?: number | null
  dettes?: number | null
  nombrePersonnes?: number | null
}

export interface SuggestionCategorie {
  categorie: categorieDemandeur | null
  // Reste a vivre en euros par jour et par personne (null si incalculable).
  resteAVivreParJourParPersonne: number | null
  raison: string
}

const eur = (n: number) =>
  n.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 })

// Meme calcul que la fiche demande et le PDF de decision :
// (revenus + revenus conjoint + APL - loyer - energie - autres charges) / personnes / 30.
export function suggererCategorie(d: DemandeFinances, seuils: SeuilsCategorie): SuggestionCategorie {
  const { seuilPauvreParJourParPersonne: pauvre, seuilNecessiteuxParJourParPersonne: necessiteux } = seuils
  const personnes = d.nombrePersonnes ?? 0
  if (personnes < 1) {
    return {
      categorie: null,
      resteAVivreParJourParPersonne: null,
      raison: "Nombre de personnes du foyer non renseigné : impossible de calculer le reste à vivre.",
    }
  }

  const revenus = (d.revenus ?? 0) + (d.revenusConjoint ?? 0) + (d.apl ?? 0)
  const charges = (d.loyer ?? 0) + (d.facturesEnergie ?? 0) + (d.autresCharges ?? 0)
  const rav = (revenus - charges) / personnes / 30
  const ravTexte = `${eur(rav)} par jour et par personne`

  if (rav < pauvre) {
    return { categorie: 'Pauvre', resteAVivreParJourParPersonne: rav, raison: `Reste à vivre de ${ravTexte}, sous le seuil de ${eur(pauvre)}.` }
  }
  if (rav < necessiteux) {
    return { categorie: 'NCessiteux', resteAVivreParJourParPersonne: rav, raison: `Reste à vivre de ${ravTexte}, sous le seuil de ${eur(necessiteux)}.` }
  }
  if ((d.dettes ?? 0) > 0) {
    return {
      categorie: 'LourdementEndett',
      resteAVivreParJourParPersonne: rav,
      raison: `Reste à vivre de ${ravTexte} (pas sous le seuil de ${eur(necessiteux)}), avec une dette de ${eur(d.dettes ?? 0)}.`,
    }
  }
  return {
    categorie: null,
    resteAVivreParJourParPersonne: rav,
    raison: `Reste à vivre de ${ravTexte}, pas sous le seuil de ${eur(necessiteux)} et sans dette : aucune catégorie proposée.`,
  }
}
