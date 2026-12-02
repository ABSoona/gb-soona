import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';

// Propose de passer en comite sans visite, a titre d'exception confirmee.
// `demanderException(retry)` ouvre la boite ; `retry` relance la mise a jour
// avec exceptionVisiteComite: true une fois la case cochee.
export function useExceptionVisiteComite() {
  const [retry, setRetry] = useState<(() => Promise<unknown>) | null>(null);
  const [confirme, setConfirme] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fermer = () => {
    setRetry(null);
    setConfirme(false);
  };

  const demanderException = (relance: () => Promise<unknown>) => {
    setConfirme(false);
    setRetry(() => relance);
  };

  const handleConfirm = async () => {
    if (!retry) return;
    setIsSubmitting(true);
    try {
      await retry();
      fermer();
    } catch {
      // Erreur deja affichee par useDemandeService : on laisse la boite ouverte.
    } finally {
      setIsSubmitting(false);
    }
  };

  const ExceptionVisiteDialog = (
    <AlertDialog open={retry !== null} onOpenChange={(open) => !open && fermer()}>
      <AlertDialogContent>
        <AlertDialogHeader className="text-left">
          <AlertDialogTitle>Visite obligatoire</AlertDialogTitle>
          <AlertDialogDescription>
            Une visite est obligatoire pour passer en comité. Voulez-vous vraiment passer en comité ?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-start gap-2">
          <Checkbox
            id="exception-visite-comite"
            checked={confirme}
            onCheckedChange={(checked) => setConfirme(checked === true)}
          />
          <Label htmlFor="exception-visite-comite" className="font-normal leading-snug">
            Je confirme qu'il s'agit d'une exception, la visite n'est pas requise
          </Label>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>Annuler</AlertDialogCancel>
          <Button onClick={handleConfirm} disabled={!confirme || isSubmitting}>
            {isSubmitting ? 'Passage en cours...' : 'Passer en comité'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { demanderException, ExceptionVisiteDialog };
}
