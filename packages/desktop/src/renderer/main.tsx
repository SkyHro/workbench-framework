import "@arco-design/web-react/es/_util/react-19-adapter";
import "@arco-design/web-react/dist/css/arco.css";
import "./style.css";
import { createRoot } from "react-dom/client";
import { I18nextProvider } from "react-i18next";
import { App } from "./app/App";
import { rendererI18n } from "./app/i18n";

createRoot(document.getElementById("root")!).render(
  <I18nextProvider i18n={rendererI18n}>
    <App />
  </I18nextProvider>,
);
