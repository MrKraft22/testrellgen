import { createRoot } from "react-dom/client";
import App from "./App";
import { TelegramProvider } from "./contexts/TelegramContext";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <TelegramProvider>
    <App />
  </TelegramProvider>
);
