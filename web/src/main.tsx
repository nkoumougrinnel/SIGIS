import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";
import { TooltipProvider } from "./components/ui/tooltip";
import { FournisseurSession } from "./lib/session";
import { FournisseurTheme } from "./lib/theme";
import "./index.css";

const clientRequetes = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <FournisseurTheme>
      <QueryClientProvider client={clientRequetes}>
        <FournisseurSession>
          <TooltipProvider delayDuration={200}>
            <BrowserRouter>
              <App />
            </BrowserRouter>
          </TooltipProvider>
        </FournisseurSession>
      </QueryClientProvider>
    </FournisseurTheme>
  </StrictMode>,
);
