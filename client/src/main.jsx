import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { ErrorBoundary } from "./components/ui/ErrorBoundary.jsx";
import { tryReloadForChunkUpdate } from "./utils/chunkRecovery.js";
import "./index.css";

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    if (tryReloadForChunkUpdate()) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById("root")).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
