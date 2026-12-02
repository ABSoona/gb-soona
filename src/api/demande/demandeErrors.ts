import { ApolloError } from '@apollo/client';

// Code renvoye par le back (DemandeService.verifierPretPourComite) quand seule
// l'absence de visite bloque le passage en comite.
const CODE_VISITE_REQUISE_COMITE = 'VISITE_REQUISE_COMITE';

export function estErreurVisiteRequise(error: unknown): boolean {
  return (
    error instanceof ApolloError &&
    error.graphQLErrors.some(
      (e) => (e.extensions?.originalError as { code?: string } | undefined)?.code === CODE_VISITE_REQUISE_COMITE
    )
  );
}
