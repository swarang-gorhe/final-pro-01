import { createRoot } from "react-dom/client";
import { PortalizedApp } from "./AppPortals.tsx";
import "./index.css";

createRoot(document.getElementById("root")!).render(<PortalizedApp />);
