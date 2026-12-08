import { Route, Routes } from "react-router";
import { CadreApplication } from "@/components/cadre/CadreApplication";
import { RouteConnectee, RoutePublique, RouteRole } from "@/components/Gardes";
import { ComptesPersonnel } from "@/pages/ComptesPersonnel";
import { Connexion } from "@/pages/Connexion";
import { MonCompte } from "@/pages/MonCompte";
import { PageIntrouvable } from "@/pages/PageIntrouvable";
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

      <Route element={<RouteConnectee />}>
        {/* Contexte provisoire : année et semestre au lot 2, matricule de l'étudiant au lot 3. */}
        <Route element={<CadreApplication contexte="SUP'PTIC · Cycle ITT" />}>
          <Route index element={<TableauDeBord />} />
          <Route path="mon-compte" element={<MonCompte />} />
          <Route element={<RouteRole roles={["ADMIN"]} />}>
            <Route path="comptes" element={<ComptesPersonnel />} />
          </Route>
          <Route path="*" element={<PageIntrouvable />} />
        </Route>
      </Route>
    </Routes>
  );
}
