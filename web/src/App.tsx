import { Route, Routes } from "react-router";
import { CadreApplication } from "@/components/cadre/CadreApplication";
import { RouteConnectee, RoutePublique, RouteRole } from "@/components/Gardes";
import { Affectations } from "@/pages/admin/Affectations";
import { AnneeAcademique } from "@/pages/admin/AnneeAcademique";
import { Structure } from "@/pages/admin/Structure";
import { CreerCompte } from "@/pages/candidat/CreerCompte";
import { MonDossier } from "@/pages/candidat/MonDossier";
import { ComptesPersonnel } from "@/pages/ComptesPersonnel";
import { Connexion } from "@/pages/Connexion";
import { MesAffectations } from "@/pages/enseignant/MesAffectations";
import { SaisieNotes } from "@/pages/enseignant/SaisieNotes";
import { MesDocuments } from "@/pages/etudiant/MesDocuments";
import { MesNotes } from "@/pages/etudiant/MesNotes";
import { MonInscription } from "@/pages/etudiant/MonInscription";
import { MonCompte } from "@/pages/MonCompte";
import { PageIntrouvable } from "@/pages/PageIntrouvable";
import { Cloture } from "@/pages/scolarite/Cloture";
import { CodeAcces } from "@/pages/scolarite/CodeAcces";
import { DossierEtudiant } from "@/pages/scolarite/DossierEtudiant";
import { Dossiers } from "@/pages/scolarite/Dossiers";
import { Etudiants } from "@/pages/scolarite/Etudiants";
import { ImportEtudiants } from "@/pages/scolarite/ImportEtudiants";
import { Inscriptions } from "@/pages/scolarite/Inscriptions";
import { Periodes } from "@/pages/scolarite/Periodes";
import { PublicationNotes } from "@/pages/scolarite/PublicationNotes";
import { TableauDeBord } from "@/pages/TableauDeBord";

export function App() {
  return (
    <Routes>
      <Route
        path="connexion"
        element={
          <RoutePublique>
            <Connexion />
          </RoutePublique>
        }
      />
      <Route
        path="creer-compte"
        element={
          <RoutePublique>
            <CreerCompte />
          </RoutePublique>
        }
      />

      <Route element={<RouteConnectee />}>
        <Route element={<CadreApplication />}>
          <Route index element={<TableauDeBord />} />
          <Route path="mon-compte" element={<MonCompte />} />

          <Route element={<RouteRole roles={["ADMIN"]} />}>
            <Route path="annee" element={<AnneeAcademique />} />
            <Route path="structure" element={<Structure />} />
            <Route path="affectations" element={<Affectations />} />
            <Route path="comptes" element={<ComptesPersonnel />} />
          </Route>

          <Route element={<RouteRole roles={["SCOLARITE"]} />}>
            <Route path="dossiers" element={<Dossiers />} />
            <Route path="etudiants" element={<Etudiants />} />
            <Route path="etudiants/import" element={<ImportEtudiants />} />
            <Route path="etudiants/:id" element={<DossierEtudiant />} />
            <Route path="inscriptions" element={<Inscriptions />} />
            <Route path="notes" element={<PublicationNotes />} />
            <Route path="periodes" element={<Periodes />} />
            <Route path="code-acces" element={<CodeAcces />} />
            <Route path="cloture" element={<Cloture />} />
          </Route>

          <Route element={<RouteRole roles={["ENSEIGNANT"]} />}>
            <Route path="mes-affectations" element={<MesAffectations />} />
            <Route path="mes-affectations/:id" element={<SaisieNotes />} />
          </Route>

          <Route element={<RouteRole roles={["ETUDIANT"]} />}>
            <Route path="mes-notes" element={<MesNotes />} />
            <Route path="mon-inscription" element={<MonInscription />} />
            <Route path="mes-documents" element={<MesDocuments />} />
          </Route>

          <Route element={<RouteRole roles={["CANDIDAT"]} />}>
            <Route path="mon-dossier" element={<MonDossier />} />
          </Route>

          <Route path="*" element={<PageIntrouvable />} />
        </Route>
      </Route>
    </Routes>
  );
}
