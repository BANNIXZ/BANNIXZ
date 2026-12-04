import { memo } from "react";
import { CircleHelp, History, ShieldCheck } from "lucide-react";
import { APP_CODENAME, APP_VERSION } from "../config/releases";

function HelpPageComponent() {
  return (
    <div className="placeholder-panel">
      <div className="placeholder-orbit">
        <div className="placeholder-icon">
          <CircleHelp size={28} />
        </div>
      </div>

      <h2>XEON HUB V{APP_VERSION}</h2>
      <p>
        Локальное приложение для мониторинга компьютера и системных
        инструментов Windows. Часть разделов пока находится в разработке.
      </p>

      <div className="placeholder-status">
        <span />
        {APP_CODENAME} · В РАЗРАБОТКЕ
      </div>

      <div className="release-roadmap-note" style={{ marginTop: 24, textAlign: "left" }}>
        <div><History size={18} /></div>
        <p>
          <strong>История версий</strong>
          <span>Открой «Журнал обновлений», чтобы посмотреть выпуски, кодовые имена и план развития XEON HUB.</span>
        </p>
      </div>

      <div className="placeholder-footnote">
        <ShieldCheck size={14} />
        ДАННЫЕ ОБРАБАТЫВАЮТСЯ ЛОКАЛЬНО
      </div>
    </div>
  );
}

export const HelpPage = memo(HelpPageComponent);
