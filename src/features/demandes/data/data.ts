import { DemandeStatus } from '@/model/demande/Demande'

export const demandeStatusColor = new Map<DemandeStatus, string>([
  ['recue', 'bg-teal-100/30 text-teal-900 dark:text-teal-200 border-teal-200'],
  ['en_visite', 'bg-sky-200/40 text-sky-900 dark:text-sky-100 border-sky-300'],
  ['en_pre_commision', 'bg-indigo-200/40 text-indigo-900 dark:text-indigo-100 border-indigo-300'],
  ['en_commision', 'bg-sky-200/40 text-sky-900 dark:text-sky-100 border-sky-300'],
  [
    'clôturée',
    'bg-neutral-300/40 border-neutral-300',
  ],
  [
    'refusée',
    'bg-destructive/10 dark:bg-destructive/50 text-destructive dark:text-primary border-destructive/10',
  ],
  ['EnCours', 'bg-teal-100/50 text-teal-900 dark:text-teal-200 border-teal-200'],
  ['EnAttente', 'bg-yellow-100/50 text-yellow-900 dark:text-yellow-200 border-yellow-200'],
  [
    'Abandonnée',
    'bg-neutral-300/40 border-neutral-300',
  ],
  ['EnAttenteDocs', 'bg-purple-100/50 text-purple-900 dark:text-purple-200 border-purple-200']


])
export const demandeStatusTypes =
  [
    { label: 'Reçue', value: 'recue' },
    { label: 'Attente justificatifs', value: 'EnAttenteDocs' },
    { label: 'En visite', value: 'en_visite' },
    { label: 'Pré-comité', value: 'en_pre_commision' },
    { label: 'En comité', value: 'en_commision' },
    { label: 'En cours', value: 'EnCours' },
    { label: 'Clôturée', value: 'clôturée' },
    { label: 'En attente', value: 'EnAttente' },
    { label: 'Refusée', value: 'refusée' },
    { label: 'Abandonnée', value: 'Abandonnée' },

    

  ] as const


export const categorieTypes =
  [
    { label: 'Lourdement endetté', value: 'LourdementEndett' },
    { label: 'Nécessiteux', value: 'NCessiteux' },
    { label: 'Pauvre', value: 'Pauvre' },
    { label: 'Aucune', value: 'Aucune' },

  ] as const


