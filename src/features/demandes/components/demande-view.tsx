'use client'


import { useContactService } from '@/api/contact/contact-service'
import { shareFicheVisite, useDemandeAutreChargeService, useDemandeDetteDetailService, useDemandeService, useDemandeSituationHistoryService } from '@/api/demande/demandeService'
import { useDocumentService } from '@/api/document/documentService'
import { useTypeDocumentService } from '@/api/typeDocument/typeDocumentService'
import { useUserServicev2 } from '@/api/user/userService.v2'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { columns as aidecolumns } from '@/features/aides/components/aides-columns'
import { AidesDialogs } from '@/features/aides/components/aides-dialogs'
import { AidesTable } from '@/features/aides/components/aides-table'
import { useAides } from '@/features/aides/context/aides-context'
import { DocumentsManager } from '@/features/documents/documents-manager'
import { useDocumentActions } from '@/features/documents/useDocumentActions'
import { getUserId } from '@/lib/session'
import { ActivityType, categorieDemandeur, Demande, DemandeStatus, situationFamilleTypes, situationTypes } from '@/model/demande/Demande'
import { Document } from '@/model/document/Document'
import { TypeDocument } from '@/model/typeDocument/typeDocument'
import { User } from '@/model/user/User'
import { TabsContent } from '@radix-ui/react-tabs'
import { useNavigate } from '@tanstack/react-router'
import { addMonths } from 'date-fns'
import { ArrowDown, ArrowUp, ChevronDown, Files, Info, Minus, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { categorieTypes } from '../data/data'
import CoordinateursMapSheet from './assign-coordinateur'
import { AssignDemandeSheet } from './assign-demande-dialog'
import { useConfirmDialog } from './demande-confirm-dialog'
import { DocsRequestSheet } from './DocsRequestSheet'
import { DecisionSheet } from './DecisionSheet'
import { useDecisionService } from '@/api/decision/decisionService'
import { DecisionType } from '@/model/decision/Decision'
import { NoteSuiviSheet } from './NoteSuiviSheet'
import { FicheVisiteShareSheet } from './shareFicheVisite'
import { useVisiteService } from '@/api/visite/invitationService'
import { Visite } from '@/model/visite/Visite'
import { DemandeSuiviActions } from './DemandeSuiviActions'
import { EntretienSuiviSheet } from './EntretienSuiviSheet'
import { calculerAge } from '@/lib/utils'
import { Spinner } from '@/components/ui/spinner'
import { TelegramSheet } from './TelegramSheet'
import { telegramPublish } from '@/api/telegram/telegramService'
import { buildTelegramMessage, telegramSuggestion } from './telegram-utils'
import { toast } from '@/hooks/use-toast'
import { estErreurVisiteRequise } from '@/api/demande/demandeErrors'
import { useExceptionVisiteComite } from './exception-visite-comite-dialog'


interface Props {
  currentRow: Demande,
  showContact?: boolean,
  showAides?: boolean,
  showDocuements?: boolean,


}

export function DemandeView({ currentRow, showContact = true, showAides = true, showDocuements = true }: Props) {
  if (!currentRow) {
    return null
  }

  const { documents, loading: isLoadingDocuments } = useDocumentService({
    where: { demande: { id: currentRow.id } }
  });

  const suiviDdemandeur = documents.filter((doc: Document) => doc.typeDocument?.rattachement === "Demande");
  const userId = getUserId();
  const { handleFileUpload, handleDelete, handleDeleteMany } = useDocumentActions({ demande: { id: currentRow.id } });
  const { createDemandeActivity, updateDemande } = useDemandeService({ where: { id: { equals: currentRow.id } }, skipQuery: true });
  const [openNoteSheet, setOpenNoteSheet] = useState(false);
  const [openEntretienSheet, setOpenEntretienSheet] = useState(false);
  const [openRelanceSheet, setOpenRelanceSheet] = useState(false);
  const [openShareFicheVisite, setOpenShareFicheVisite] = useState(false);
  const [openTelegramSheet, setOpenTelegramSheet] = useState(false);

  const [openDocsRequestSheet, setOpenDocsRequestSheet] = useState(false);
  const [openAssignDemandeSheet, setOpenAssignDemandeSheet] = useState(false);
  const [openVisiteSheet, setOpenVisiteSheet] = useState(false);
  const [decisionSheetType, setDecisionSheetType] = useState<DecisionType | null>(null);
  const { createDecision } = useDecisionService();

  const { openConfirmDialog, ConfirmDialogComponent } = useConfirmDialog()
  const { demanderException, ExceptionVisiteDialog } = useExceptionVisiteComite()
  const pendingStatusUpdate = useRef(false);
  const nextStatusRef = useRef<DemandeStatus | null>(null);
  const fewAidesColumns = aidecolumns.filter(column =>
    column.id && ['dateAide', 'montant', 'frequence', 'status'].includes(column.id)
  );
  const totalRevenus = (currentRow?.revenus ?? 0) + (currentRow?.revenusConjoint ?? 0) + (currentRow?.apl ?? 0)
  const totalCharges = (currentRow?.loyer ?? 0) + (currentRow?.facturesEnergie ?? 0) + (currentRow?.autresCharges ?? 0)
  const totalDettes = currentRow?.dettes ?? 0
  const totalAides = currentRow?.contact?.aides?.reduce((acc, aide) => acc + (aide.montant ?? 0), 0) ?? 0
  const resteAVivre = totalRevenus - totalCharges
  const resteAVivreParPersonne = resteAVivre > 0 ? resteAVivre / currentRow.nombrePersonnes / 30 : 0

  // 🔥 Comparaison avec la dernière situation historisée (voir DemandeSituationHistoryDrawer)
  // pour afficher une flèche de tendance sur chaque indicateur.
  const { demandeSituationHistories } = useDemandeSituationHistoryService(currentRow.id);
  const latestHistory = demandeSituationHistories[0];
  const histRevenus = latestHistory ? (latestHistory.revenus ?? 0) + (latestHistory.revenusConjoint ?? 0) + (latestHistory.apl ?? 0) : undefined;
  const histCharges = latestHistory ? (latestHistory.loyer ?? 0) + (latestHistory.facturesEnergie ?? 0) + (latestHistory.autresCharges ?? 0) : undefined;
  const histDettes = latestHistory ? (latestHistory.dettes ?? 0) : undefined;
  const histResteAVivre = histRevenus !== undefined && histCharges !== undefined ? histRevenus - histCharges : undefined;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const fileInputMultiRef = useRef<HTMLInputElement>(null);
  const [selectedTypeId, setSelectedTypeId] = useState<number | null>(null);
  const { sendMessage, sendWhatsappMessage } = useContactService({ where: { id: { equals: currentRow.contact.id } }, skipQuery: true }); // ✅ Utilisation du service

  const { visites, createVisite, refetch: refetchVisites } = useVisiteService({ where: { demande: { id: currentRow.id } } })

  const hasDocument = suiviDdemandeur && suiviDdemandeur.length > 0
  const { setOpenAide, setPendingDecisionId } = useAides()
  const { typeDocuments }: { typeDocuments: TypeDocument[] } = useTypeDocumentService();
  const typeDocumentsDemande = typeDocuments.filter((e) => (e.rattachement == "Demande" && e.internalCode !== 'unknown_demande'))
  const typeDocumentUnknown = typeDocuments.filter((e) => (e.rattachement == "Demande" && e.internalCode == 'unknown_demande'))[0]
  const handleTypeClick = (typeId: number) => {
    setSelectedTypeId(typeId);
    fileInputRef.current?.click();
  };
  const navigate = useNavigate();
  const { users }: { users: User[] } = useUserServicev2({ where: { role: { equals: "tresorier" } } })
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];

    if (file && selectedTypeId) {
      await handleFileUpload(currentRow.contact.id, file, selectedTypeId, currentRow.id);
      setSelectedTypeId(null);
      e.target.value = '';
    }
  };
  const handleMultipleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;
    for (const file of files) {
      // Optionnel : demander à l'utilisateur le type de document (via un prompt ou une modale)
      const typeId = selectedTypeId || typeDocumentsDemande[0]?.id;
      if (!typeId) continue;

      await handleFileUpload(currentRow.contact.id, file, typeDocumentUnknown.id, currentRow.id);
    }

    // Reset input
    e.target.value = '';
  };

  const handleEchecContact = async () => {
    if (["recue", "EnAttenteDocs"].includes(currentRow.status) && (currentRow.nombreRelances && currentRow.nombreRelances > 2)) {
      nextStatusRef.current = "EnAttente";
      openConfirmDialog(
        "Mettre en attente ?",
        `Le bénéficiaire est injoignable après 4 tentavives de contact.
         Souhaitez-vous mettre la demande en attente?
         Sans retour du bénéficiaire, la demande sera cloturée automatiquement le ${addMonths(new Date(), 1).toLocaleDateString()}`,
        handleConfirmedStatusChange,
        { confirmText: "Oui", cancelBtnText: "Annuler" }
      );
    }
    await createDemandeActivity({
      titre: "Echec de contact",
      message: "Impossible de joindre le bénéficiaire.",
      typeField: "priseContactEchec", // ici très important
      demandeId: currentRow.id,
      userId: userId!,
    });
  }


  const handleRefuserDemande = () => {
    setDecisionSheetType("Refus");
  }

  // La categorie du demandeur est choisie dans la fenetre d'approbation
  // (proposee selon le reste a vivre), plus besoin de la renseigner avant.
  const handleAcceptDemande = () => {
    setDecisionSheetType("Approbation");
  }

  const handleAjournerDemande = () => {
    setDecisionSheetType("Ajournement");
  }

  // Memorise la decision d'approbation en cours pour pouvoir re-rattacher
  // chaque aide ajoutee via la boucle "ajouter une autre aide ?" (voir
  // handleAskAgainAide) - pendingDecisionId est remis a null des que la
  // sheet d'ajout se ferme, donc pas fiable seul pour le 2e tour.
  const lastApprovalDecisionIdRef = useRef<number | null>(null);

  const handleSubmitDecision = async ({ type, motivation, categorieDemandeur }: { type: DecisionType; motivation: string; categorieDemandeur?: categorieDemandeur }) => {
    const decision = await createDecision({
      demandeId: currentRow.id,
      type,
      motivation,
      acteurId: userId!,
      ...(categorieDemandeur ? { categorieDemandeur } : {}),
    });

    if (type === "Approbation") {
      const firstTresorier: User | undefined = users.length > 0 ? users[0] : undefined;
      if (firstTresorier) {
        await updateDemande(currentRow.id, { acteur: { id: firstTresorier.id } });
      }
      if (decision?.id) {
        lastApprovalDecisionIdRef.current = decision.id;
        setPendingDecisionId(decision.id);
        setOpenAide('add');
      }
    }
  }

  const handleAskAgainAide = async () => {
    openConfirmDialog(
      "Ajouter une autre aide ?",
      "Souhaitez-vous ajouter une autre aide ?",
      () => {
        if (lastApprovalDecisionIdRef.current) {
          setPendingDecisionId(lastApprovalDecisionIdRef.current);
        }
        setOpenAide('add');
      },
      { confirmText: "Oui", cancelBtnText: "Annuler" }
    );
  }

  const handleSubmitNote = async ({ titre, message }: { titre: string; message: string }) => {
    await createDemandeActivity({
      titre,
      message,
      typeField: "note", // ici très important
      demandeId: currentRow.id,
      userId: userId!,
    });
  };
  const handleSubmitEntretien = async ({ message }: { message: string }) => {
    await createDemandeActivity({
      titre: "Entretien avec le bénéficiaire",
      message: message,
      typeField: "priseContactReussie", // ici très important
      demandeId: currentRow.id,
      userId: userId!,
    });
  };
  const handleSubmitRelance = async ({ message }: { message: string }) => {
    await createDemandeActivity({
      titre: "Relance écrite",
      message: message,
      typeField: "relanceEcrite",
      demandeId: currentRow.id,
      userId: userId!,
    });
  };


  const handleSubmitFicheVisite = async ({ userId }: { userId: string; message: string }) => {
    await shareFicheVisite({ demandeId: currentRow.id, userId: userId, subordoneId: userId });
    setOpenShareFicheVisite(false);
  };

  const handleSubmitTelegram = async ({ message,authoriseVote,recommandation }: { message: string, authoriseVote:boolean,recommandation:telegramSuggestion }) => {
    const lines = buildTelegramMessage(currentRow);
    const demandeUrl = `${window.location.origin}/demandes/${currentRow.id}`;
    await telegramPublish({
      demandeId: currentRow.id,
      title: `Demande #${currentRow.id}`,
      lines,
      demandeUrl: demandeUrl,
      authoriseVote : authoriseVote,
      recommandation:recommandation,
      message : message
    });

    setOpenTelegramSheet(false);
  };

  const handDownloadFicheVisite = async () => {
    navigate({ to: `/demandes/${currentRow.id}/pdf` });
  }

  const handleSubmitDocsRequest = async ({
    objet,
    message,
    sendMail,
    includeUploadLink,
    sendWhatsapp,
    whatsappMessage,
  }: {
    objet: string;
    message: string;
    sendMail: boolean;
    includeUploadLink: boolean;
    sendWhatsapp: boolean;
    whatsappMessage: string;
  }) => {
    if (sendMail) {
      await sendMessage({
        contactId: currentRow.contact.id.toString(),
        objet,
        message,
        demandeId: currentRow.id,
        includeUploadLink,
      });
    }
    if (sendWhatsapp) {
      await sendWhatsappMessage({
        contactId: currentRow.contact.id.toString(),
        message: whatsappMessage,
      });
    }
    await updateDemande(currentRow.id, { status: "EnAttenteDocs" });
  };

  const handleConfirmedStatusChange = async () => {
    if (nextStatusRef.current) {
      await updateDemande(currentRow.id, { status: nextStatusRef.current });
    }
    nextStatusRef.current = null;
  };

  const handleDocsRequest = async () => {
    setOpenDocsRequestSheet(true)
  };

  const handleOpenVisiteSheet = async () => {
    setOpenVisiteSheet(true); // Ouvre la Sheet
  };


  const handleAbandonnerDemande = async () => {
    await updateDemande(currentRow.id, { status: "Abandonnée" });
  }

  const handleOpenAssigSheet = async () => {
    setOpenAssignDemandeSheet(true); // Ouvre la Sheet
  };

  const handleSubmitAssignDemande = async ({ userId }: { userId: string; message: string }) => {
    await updateDemande(currentRow.id, { acteur: { id: userId } })
  };

  const hasContactAttempts: boolean = (currentRow.demandeActivities.filter((e) => (e.typeField === "priseContactReussie"))).length > 0
  const hasPedingVisite: boolean = visites.filter((e: Visite) => (e.status === 'Programee' || e.status === 'Planifiee')).length > 0

  async function handleChnageToEnComite() {
    await createDemandeActivity({
      titre: "Rapport de visite ajouté",
      message: "Un rapport de visite a été ajouté à la demande.",
      typeField: "docAjout",
      demandeId: currentRow.id,
      userId: userId!,
    });

    if (currentRow.status === "en_visite") {
      pendingStatusUpdate.current = true;
      openConfirmDialog(
        "Passer la demande en commission ?",
        "Souhaitez-vous soumette cette demande à la comité » ?",
        async () => {
          if (pendingStatusUpdate.current) {

            pendingStatusUpdate.current = false;
            // Le refus du controle avant comite est deja affiche par
            // useDemandeService : on ferme simplement la confirmation.
            await updateDemande(currentRow.id, {
              status: "en_commision",

            }).catch(() => {});
          }
        },
        { confirmText: "Confirmer", cancelBtnText: "Annuler", destructive: false }
      );
    }
  }

  async function handleSubmitToComite() {
    openConfirmDialog(
      "Soumettre au comité ?",
      "Souhaitez-vous faire passer cette demande en \"En comité\" pour qu'elle soit examinée lors du prochain comité ?",
      async () => {
        // Le refus du controle avant comite est deja affiche par
        // useDemandeService : on ferme simplement la confirmation. Seule
        // l'absence de visite peut etre levee, sur exception confirmee.
        await updateDemande(currentRow.id, { status: "en_commision" }).catch((error) => {
          if (estErreurVisiteRequise(error)) {
            demanderException(() =>
              updateDemande(currentRow.id, { status: "en_commision", exceptionVisiteComite: true })
            );
          }
        });
      },
      { confirmText: "Confirmer", cancelBtnText: "Annuler" }
    );
  }

  async function onRapportAdded() {
    handleChnageToEnComite()
  }

  async function onVisitDone() {
    handleChnageToEnComite()
  }

  const handleAssign = async (data: { visiteur: User }) => {
    console.log("Assignation déclenchée côté parent avec :", data.visiteur.id);
    const coordinateur = data.visiteur.superieur ?? data.visiteur;
    await createVisite({ acteur: { id: data.visiteur.id }, demande: { id: currentRow.id }, status: 'Programee' })
    await updateDemande(currentRow.id, {
      status: "en_visite", acteur: { id: coordinateur.id }

    });


    setOpenVisiteSheet(false);
  };

  return (
    
    <div className="sm:min-w-full grid grid-cols-1 xl:grid-cols-3 2xl:grid-cols-3 md:grid-cols-1 gap-6 mt-6">
      {currentRow.telegramComiteeAction && (
  <div className="col-span-full">
    <Card className="border-green-500 bg-green-50 dark:bg-green-900/20">
      <CardContent className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 p-4">
        <div>
          <p className="font-semibold text-green-700 dark:text-green-300">
            Demande traitée lors du comité Telegram
          </p>
          <p className="text-sm text-green-600 dark:text-green-400">
            Vous pouvez confirmer la décision et ajouter une aide.
          </p>
        </div>

        <Button onClick={handleAcceptDemande}>
          Confirmer
        </Button>
      </CardContent>
    </Card>
  </div>
)}

      {showContact && (
        <div className="col-span-1">
          <DemandeSuiviActions
            currentRow={currentRow}
            hasContactAttempts={hasContactAttempts}
            hasDocument={hasDocument}
            hasPedingVisite={hasPedingVisite}
            handleAcceptDemande={handleAcceptDemande}
            handleRefuserDemande={handleRefuserDemande}
            handleEchecContact={handleEchecContact}
            handleSuccessContact={setOpenEntretienSheet}
            setOpenRelanceSheet={setOpenRelanceSheet}
            setOpenNoteSheet={setOpenNoteSheet}
            handleOpenAssigSheet={handleOpenAssigSheet}
            handleDocsRequest={handleDocsRequest}
            handleOpenVisiteSheet={handleOpenVisiteSheet}
            setOpenShareFicheVisite={setOpenShareFicheVisite}
            setOpenTelegramSheet={setOpenTelegramSheet}
            handleAbandonnerDemande={handleAbandonnerDemande}
            handleSubmitToComite={handleSubmitToComite}
            handleAjournerDemande={handleAjournerDemande}
            onRapportAdded={onRapportAdded}
            onVisitDone={onVisitDone}
          />
        </div>
      )}
      <DecisionSheet
        type={decisionSheetType}
        demande={currentRow}
        onOpenChange={(open) => !open && setDecisionSheetType(null)}
        onSubmit={handleSubmitDecision}
      />
      <NoteSuiviSheet
        open={openNoteSheet}
        onOpenChange={setOpenNoteSheet}
        onSubmit={handleSubmitNote}
      />

      <EntretienSuiviSheet
        open={openEntretienSheet}
        onOpenChange={setOpenEntretienSheet}
        onSubmit={handleSubmitEntretien}
      />
      <EntretienSuiviSheet
        open={openRelanceSheet}
        onOpenChange={setOpenRelanceSheet}
        onSubmit={handleSubmitRelance}
        title="Relance écrite"
        placeholder="Ecrire le contenu de la relance envoyée au bénéficiaire"
      />
      <FicheVisiteShareSheet
        open={openShareFicheVisite}
        onOpenChange={setOpenShareFicheVisite}
        onSubmit={handleSubmitFicheVisite}
        onDownload={handDownloadFicheVisite}
      />
      <TelegramSheet
        open={openTelegramSheet}
        onOpenChange={setOpenTelegramSheet}
        onSubmit={handleSubmitTelegram}

      />

      <DocsRequestSheet
        open={openDocsRequestSheet}
        onOpenChange={setOpenDocsRequestSheet}
        onSubmit={handleSubmitDocsRequest}
        contactHasEmail={!!currentRow.contact?.email}
        contactHasPhone={!!currentRow.contact?.telephone}
      />
      <AssignDemandeSheet
        open={openAssignDemandeSheet}
        onOpenChange={setOpenAssignDemandeSheet}
        onSubmit={handleSubmitAssignDemande}
      />
      <CoordinateursMapSheet
        open={openVisiteSheet}
        onOpenChange={setOpenVisiteSheet}
        contactId={currentRow.contact.id}
        onAssign={handleAssign}
      />
      <div className={`${showContact ? "col-span-2" : "col-span-3 "} space-y-6`}>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-2">
          <InfoCard
            title="Revenus"
            value={`${totalRevenus?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`}
            trend={histRevenus !== undefined ? <TrendIndicator current={totalRevenus} previous={histRevenus} label="Revenus" /> : undefined}
          />
          <InfoCard
            title="Charges"
            value={`${totalCharges?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`}
            trend={histCharges !== undefined ? <TrendIndicator current={totalCharges} previous={histCharges} invert label="Charges" /> : undefined}
          />
          <InfoCard
            title="Dettes"
            value={`${totalDettes?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`}
            trend={histDettes !== undefined ? <TrendIndicator current={totalDettes} previous={histDettes} invert label="Dettes" /> : undefined}
          />
          <InfoCard title="Historique Aides" value={`${totalAides?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`} />
          <InfoCard title="Reste à Vivre" subtitle={resteAVivreParPersonne ? `${resteAVivreParPersonne?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}  par j/pers` : ""}
            value={`${resteAVivre?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`}
            trend={histResteAVivre !== undefined ? <TrendIndicator current={resteAVivre} previous={histResteAVivre} label="Reste à vivre" /> : undefined}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card className="h-full">
            <CardHeader>
              <CardTitle>Informations sur le Bénéficiaire</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <DetailRow label="Nom et Prénom" value={`${currentRow?.contact?.nom} ${currentRow?.contact?.prenom}`} link={`/contacts/${currentRow.contact.id}`} capitalize={true} />
              <DetailRow
                label="Âge"
                value={
                  currentRow?.contact?.dateNaissance
                    ? `${calculerAge(currentRow.contact.dateNaissance)} ans`
                    : '-'
                }
              />
              <DetailRow label="Email" value={currentRow?.contact.email ?? '-'} />
              <DetailRow label="Tél" value={currentRow?.contact.telephone ?? '-'} />
              <DetailRow label="Adresse" value={currentRow?.contact.adresse ?? '-'} capitalize={true} />
              <DetailRow label="Code Postal" value={currentRow?.contact.codePostal ?? '-'} />
              <DetailRow label="Ville" value={currentRow?.contact.ville ?? '-'} capitalize={true} />
            </CardContent>
          </Card>
          <div className="col-span-1">
            <Card className="h-full">
              <CardHeader>
                <CardTitle>Situation Personnelle et financière</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                <Tabs defaultValue="Situation" className="w-full ">
                  <TabsList className="grid w-full grid-cols-3 mb-6 ">
                    <TabsTrigger value="Situation">Situation</TabsTrigger>
                    <TabsTrigger value="Revenues">Revenues</TabsTrigger>
                    <TabsTrigger value="Charges">Charges</TabsTrigger>
                  </TabsList>
                  <TabsContent value='Situation' className="space-y-2">
                    <DetailRow label="Situation F." value={situationFamilleTypes.find(s => s.value === currentRow?.situationFamiliale)?.label ?? '-'} />
                    <DetailRow label="Situation Pro." value={situationTypes.find(s => s.value === currentRow?.situationProfessionnelle)?.label ?? '-'} />
                    {currentRow?.situationFamiliale === 'marié' && <DetailRow label="Situation Pro. Conjoint" value={situationTypes.find(s => s.value === currentRow?.situationProConjoint)?.label ?? '-'} />}
                    {(currentRow?.nombreEnfants > 0) && <DetailRow label="Nombre d'enfants" value={currentRow?.nombreEnfants ?? '0'} />}
                    {(currentRow?.nombreEnfants > 0) && <DetailRow label="Ages Enfants" value={currentRow?.agesEnfants ?? '-'} />}
                    <DetailRow label="Categorie" value={categorieTypes.find(s => s.value === currentRow?.categorieDemandeur)?.label ?? '-'} />
                  </TabsContent>
                  <TabsContent value='Revenues' className="space-y-2">
                    <DetailRow label="Revenus personnels" value={`${currentRow?.revenus?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`} />
                    {currentRow?.situationFamiliale === 'marié' && <DetailRow label="Revenus du conjoint" value={`${currentRow?.revenusConjoint?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 }) ?? '0'}`} />}
                    <DetailRow label="APL" value={`${currentRow?.apl?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 }) ?? '0'}`} />
                    <DetailMultiLineRow label="Aides diverses" value={currentRow?.autresAides ?? '-'} />
                  </TabsContent>
                  <TabsContent value='Charges' className="space-y-2">
                    <DetailRow label="Loyer" value={`${currentRow?.loyer?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })} `} />
                    <DetailRow label="Factures Énergie" value={`${currentRow?.facturesEnergie?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`} />
                    <DetailRow
                      label="Dettes"
                      value={
                        <span className="inline-flex items-center gap-1.5">
                          {`${currentRow?.dettes?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })}`}
                          {!!currentRow?.dettes && (
                            <DettesDetail demandeId={currentRow.id} />
                          )}
                        </span>
                      }
                    />
                    <DetailRow
                      label="Autres charges"
                      value={
                        <span className="inline-flex items-center gap-1.5">
                          {`${currentRow?.autresCharges?.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 }) ?? 0} `}
                          {!!currentRow?.autresCharges && (
                            <AutresChargesDetail demandeId={currentRow.id} />
                          )}
                        </span>
                      }
                    />
                    <DetailMultiLineRow label="Nature dettes" value={currentRow?.natureDettes ?? '-'} />
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-1 gap-4">
          {showAides &&
            <Card>
              <CardHeader>
                <CardTitle>Historique des aides Reçues</CardTitle>
              </CardHeader>
              <CardContent>
                {currentRow?.contact.aides && currentRow?.contact.aides.length > 0 ? (
                  <AidesTable data={currentRow?.contact.aides} columns={fewAidesColumns} hideTools={true} hideActions={false} />
                ) : (
                  <p className="text-gray-500">Aucune aide reçue.</p>
                )}
              </CardContent>
            </Card>
          }
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-1 gap-4">
          {showDocuements &&
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Justificatifs du bénéficiaire</CardTitle>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant='outline' size="sm" >
                      Ajouter <ChevronDown className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    {typeDocumentsDemande?.map((type: TypeDocument) => (
                      <DropdownMenuItem key={type.id} onClick={() => handleTypeClick(type.id)}>
                        {type.label}
                      </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => fileInputMultiRef.current?.click()}>
                      <Files className="mr-2 h-4 w-4" />
                      Charger plusieurs documents
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <input ref={fileInputRef} type="file" className="hidden" onChange={handleFileChange} />
                <input
                  ref={fileInputMultiRef}
                  type="file"
                  className="hidden"
                  multiple
                  onChange={handleMultipleFileChange}
                />
              </CardHeader>
              <CardContent className="text-xl font-bold">
                {isLoadingDocuments ? (
                  <div className="flex justify-center py-6">
                    <Spinner size="large" />
                  </div>
                ) : (
                  <DocumentsManager
                    attachement="Demande"
                    documents={suiviDdemandeur}
                    contactId={currentRow?.contact.id}
                    onUpload={handleFileUpload}
                    onDelete={handleDelete}
                    onDeleteMany={handleDeleteMany}
                  />
                )}
              </CardContent>
            </Card>
          }
        </div>
      </div>
      {ConfirmDialogComponent}
      {ExceptionVisiteDialog}
      <AidesDialogs showContactSearch={false} forContactId={currentRow.contact.id} forDemandeId={currentRow.id} showDemandeSearch={false} 
      onSuccess={handleAskAgainAide}
     />
    </div>
  )
}

function DetailRow({ label, value, link, capitalize = false }: { label: string; value: React.ReactNode; link?: string, capitalize?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <div className="flex items-center w-3/5">
        <span className=" whitespace-nowrap label-style">{label}</span>
      </div>
      <div className={`text-right value-style whitespace-nowrap overflow-hidden truncate ${capitalize && `first-letter:uppercase`}`}>
        {link ? (
          <a href={link} target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-500 hover:underline">
            {value}
          </a>
        ) : (
          value
        )}
      </div>
    </div>
  );
}

// 🔥 Icone affichant, au clic, le detail (nom + montant) de la composition
// des "Autres charges" (voir DemandeAutreCharge). Charge la composition
// uniquement a l'ouverture du popover, pas au chargement de la fiche.
function AutresChargesDetail({ demandeId }: { demandeId: number }) {
  const [open, setOpen] = useState(false);
  const { demandeAutreCharges, loading } = useDemandeAutreChargeService(open ? demandeId : undefined);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="end" onClick={(e) => e.stopPropagation()}>
        <p className="text-xs font-semibold mb-2">Composition des autres charges</p>
        {loading ? (
          <p className="text-xs text-muted-foreground">Chargement...</p>
        ) : demandeAutreCharges.length === 0 ? (
          <p className="text-xs text-muted-foreground">Aucun détail enregistré.</p>
        ) : (
          <ul className="space-y-1">
            {demandeAutreCharges.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{c.nom}</span>
                <span className="font-medium shrink-0">{c.montant.toLocaleString('fr-FR')} €</span>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

// 🔥 Meme principe que AutresChargesDetail, pour la composition des "Dettes"
// (voir DemandeDetteDetail).
function DettesDetail({ demandeId }: { demandeId: number }) {
  const [open, setOpen] = useState(false);
  const { demandeDetteDetails, loading } = useDemandeDetteDetailService(open ? demandeId : undefined);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <Info className="h-3.5 w-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-3" align="end" onClick={(e) => e.stopPropagation()}>
        <p className="text-xs font-semibold mb-2">Composition des dettes</p>
        {loading ? (
          <p className="text-xs text-muted-foreground">Chargement...</p>
        ) : demandeDetteDetails.length === 0 ? (
          <p className="text-xs text-muted-foreground">Aucun détail enregistré.</p>
        ) : (
          <ul className="space-y-1">
            {demandeDetteDetails.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{c.nom}</span>
                <span className="font-medium shrink-0">{c.montant.toLocaleString('fr-FR')} €</span>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

function DetailMultiLineRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col">
      <div className="flex items-center">
        <span className="font-medium text-gray-700 whitespace-nowrap label-style">{label}</span>

      </div>
      <div className="text-left multiline-value-style whitespace-pre-line"  >{value}</div>
    </div>
  )
}

export function InfoCard({
  title,
  value,
  subtitle,
  trend,
}: {
  title: string;
  value: string;
  subtitle?: string;
  trend?: React.ReactNode;
}) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-md whitespace-nowrap overflow-hidden truncate">
          {title}
        </CardTitle>
        {trend}
      </CardHeader>

      <CardContent className="whitespace-nowrap overflow-hidden truncate">
        <div className="text-xl font-bold truncate">{value}</div>

        {subtitle && (
          <div className="text-sm text-muted-foreground mt-1 truncate">
            {subtitle}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// 🔥 Indique si un indicateur a augmenté/diminué/stagné par rapport a la
// derniere situation historisee. `invert` = true pour les indicateurs ou une
// hausse est defavorable (Charges, Dettes) - inverse le sens des couleurs.
function TrendIndicator({
  current,
  previous,
  invert = false,
  label,
}: {
  current: number;
  previous: number;
  invert?: boolean;
  label: string;
}) {
  const diff = current - previous;
  const diffLabel = `${diff > 0 ? '+' : ''}${diff.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: 0 })}`;
  const title = `${label} : ${diffLabel} par rapport à la dernière situation historisée`;

  if (Math.abs(diff) < 1) {
    return (
      <span className="flex items-center gap-0.5 text-xs text-muted-foreground shrink-0" title={title}>
        <Minus className="h-4 w-4 shrink-0" />
        {diffLabel}
      </span>
    );
  }

  const isUp = diff > 0;
  const isFavorable = invert ? !isUp : isUp;
  const Icon = isUp ? ArrowUp : ArrowDown;
  const colorClass = isFavorable ? 'text-green-600' : 'text-red-600';

  return (
    <span className={`flex items-center gap-0.5 text-xs font-medium shrink-0 ${colorClass}`} title={title}>
      <Icon className="h-4 w-4 shrink-0" />
      {diffLabel}
    </span>
  );
}
