import { Route, Routes } from "react-router";
import { CadreApplication } from "@/components/cadre/CadreApplication";
import { MonCompte } from "@/pages/MonCompte";
import { PageIntrouvable } from "@/pages/PageIntrouvable";
import { TableauDeBord } from "@/pages/TableauDeBord";

export function App() {
  // Lot 0 : pas encore de session. La connexion (lot 1, F01) fournira
  // l'utilisateur, le contexte (année et semestre, ou matricule) et la déconnexion.
  return (
    <Routes>
      <Route element={<CadreApplication contexte="SUP'PTIC · Cycle ITT" utilisateur={null} />}>
        <Route index element={<TableauDeBord />} />
        <Route path="mon-compte" element={<MonCompte />} />
        <Route path="*" element={<PageIntrouvable />} />
      </Route>
    </Routes>
  );
}
