'use client';

import {
  getOrganizationSettings,
  updateOrganizationSettings,
} from '@/api/organizationSettings/organizationSettingsService';
import AppLayout from '@/components/layout/app-layout';
import { SEUIL_NECESSITEUX_DEFAUT, SEUIL_PAUVRE_DEFAUT } from '@/features/demandes/utils/suggerer-categorie';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/hooks/use-toast';
import { handleServerError } from '@/utils/handle-server-error';
import { IconBuildingBank } from '@tabler/icons-react';
import { useEffect, useState } from 'react';

export default function OrganizationSettingsPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [nom, setNom] = useState('');
  const [adresse, setAdresse] = useState('');
  const [rna, setRna] = useState('');
  const [email, setEmail] = useState('');
  const [telephone, setTelephone] = useState('');
  const [exigerVisitesRealiseesComite, setExigerVisitesRealiseesComite] = useState(true);
  // Saisis en texte pour accepter la virgule decimale (ex : "4,5").
  const [seuilPauvre, setSeuilPauvre] = useState(String(SEUIL_PAUVRE_DEFAUT));
  const [seuilNecessiteux, setSeuilNecessiteux] = useState(String(SEUIL_NECESSITEUX_DEFAUT));

  useEffect(() => {
    (async () => {
      try {
        const settings = await getOrganizationSettings();
        setNom(settings.nom ?? '');
        setAdresse(settings.adresse ?? '');
        setRna(settings.rna ?? '');
        setEmail(settings.email ?? '');
        setTelephone(settings.telephone ?? '');
        setExigerVisitesRealiseesComite(settings.exigerVisitesRealiseesComite ?? true);
        setSeuilPauvre(String(settings.seuilPauvreParJourParPersonne ?? SEUIL_PAUVRE_DEFAUT).replace('.', ','));
        setSeuilNecessiteux(String(settings.seuilNecessiteuxParJourParPersonne ?? SEUIL_NECESSITEUX_DEFAUT).replace('.', ','));
      } catch (e) {
        handleServerError(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    const seuilPauvreParJourParPersonne = Number(seuilPauvre.replace(',', '.').trim());
    const seuilNecessiteuxParJourParPersonne = Number(seuilNecessiteux.replace(',', '.').trim());
    if (
      seuilPauvre.trim() === '' || seuilNecessiteux.trim() === '' ||
      !Number.isFinite(seuilPauvreParJourParPersonne) || !Number.isFinite(seuilNecessiteuxParJourParPersonne) ||
      seuilPauvreParJourParPersonne < 0 || seuilNecessiteuxParJourParPersonne < 0
    ) {
      toast({ title: 'Seuils invalides', description: 'Les seuils doivent être des montants positifs.', variant: 'destructive' });
      return;
    }
    if (seuilPauvreParJourParPersonne > seuilNecessiteuxParJourParPersonne) {
      toast({ title: 'Seuils invalides', description: 'Le seuil « Pauvre » doit être inférieur ou égal au seuil « Nécessiteux ».', variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await updateOrganizationSettings({
        nom, adresse, rna, email, telephone, exigerVisitesRealiseesComite,
        seuilPauvreParJourParPersonne, seuilNecessiteuxParJourParPersonne,
      });
      toast({ title: 'Paramètres enregistrés' });
    } catch (e) {
      handleServerError(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout>
      <div className="mb-2 flex flex-wrap items-center justify-between space-y-2">
        <div>
          <h2 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <IconBuildingBank className="h-6 w-6 text-primary" />
            Général
          </h2>
          <p className="text-muted-foreground">
            Paramètres généraux de l'association et des comités.
          </p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-10">
          <Spinner size="large" />
        </div>
      ) : (
        // Main est en mode "fixed" (hauteur de l'ecran, sans defilement) :
        // c'est ce bloc qui defile, comme sur les autres pages.
        <div className="-mx-4 flex-1 overflow-auto px-4 py-1">
        <div className="space-y-4 max-w-xl pb-4">
          <div className="space-y-1">
            <h3 className="font-semibold">Coordonnées de l'association</h3>
            <p className="text-sm text-muted-foreground">
              Ces informations apparaissent sur les documents officiels (PDF de décision de comité).
            </p>
          </div>
          <div className="space-y-1.5">
            <Label>Nom</Label>
            <Input value={nom} onChange={(e) => setNom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Adresse</Label>
            <Input value={adresse} onChange={(e) => setAdresse(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>RNA</Label>
            <Input value={rna} onChange={(e) => setRna(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>E-mail</Label>
            <Input value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Téléphone</Label>
            <Input value={telephone} onChange={(e) => setTelephone(e.target.value)} />
          </div>

          <div className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">Contrôles avant passage en comité</h3>
            <p className="text-sm text-muted-foreground">
              Le code postal et la date de naissance du bénéficiaire et le nombre de personnes du foyer
              sont toujours exigés. La catégorie du demandeur est choisie lors de l'approbation.
            </p>
            <div className="flex items-start gap-2">
              <Checkbox
                id="exigerVisitesRealiseesComite"
                checked={exigerVisitesRealiseesComite}
                onCheckedChange={(checked) => setExigerVisitesRealiseesComite(checked === true)}
              />
              <Label htmlFor="exigerVisitesRealiseesComite" className="font-normal leading-snug">
                Exiger au moins une visite et que toutes les visites de la demande soient réalisées
                (les visites annulées sont ignorées)
              </Label>
            </div>
          </div>

          <div className="space-y-3 border-t pt-4">
            <h3 className="font-semibold">Catégorie proposée à l'approbation</h3>
            <p className="text-sm text-muted-foreground">
              Lors de l'approbation en comité, une catégorie de demandeur est proposée selon le reste à
              vivre par jour et par personne. Au-dessus du seuil « Nécessiteux », la catégorie
              « Lourdement endetté » est proposée si la demande comporte une dette. Un rejet passe
              toujours la catégorie à « Aucune ».
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="seuilPauvre">Pauvre : en dessous de (€ / jour / personne)</Label>
                <Input id="seuilPauvre" inputMode="decimal" value={seuilPauvre} onChange={(e) => setSeuilPauvre(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="seuilNecessiteux">Nécessiteux : en dessous de (€ / jour / personne)</Label>
                <Input id="seuilNecessiteux" inputMode="decimal" value={seuilNecessiteux} onChange={(e) => setSeuilNecessiteux(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <Button onClick={handleSave} disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </Button>
          </div>
        </div>
        </div>
      )}
    </AppLayout>
  );
}
