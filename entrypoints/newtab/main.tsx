import { createRoot } from "react-dom/client";
import { watchLanguage } from "../../lib/i18n/browser";
import { startWallpaper } from "./wallpaper";
import App from "./App";
import "./style.css";
const root = createRoot(document.getElementById("root")!);
void startWallpaper().catch(console.warn);
void watchLanguage(() => root.render(<App />));
