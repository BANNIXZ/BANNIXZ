import { ShieldCheck, Database, Zap, Settings2, Terminal, LockKeyhole } from "lucide-react";
import { windowsTools } from "../config/modules";

export function WindowsPage() {
  return (
    <div className="v3-tool-page">
      <section className="v3-tool-intro">
        <span className="v3-tool-intro-icon"><ShieldCheck size={23} /></span>
        <div><h2>Инструменты Windows</h2><p>Набор системных операций для обслуживания и диагностики. Доступность каждого инструмента будет указана отдельно — никаких скрытых изменений Windows.</p></div>
      </section>
      <section className="v3-tool-grid" aria-label="Системные инструменты">
        {windowsTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <article className="v3-tool-card" key={tool.title}>
              <span className="v3-tool-card-icon"><Icon size={20} /></span>
              <span className="v3-tool-card-copy"><strong>{tool.title}</strong><span>{tool.description}</span></span>
              <span className="v3-tool-card-status">{tool.status}</span>
            </article>
          );
        })}
      </section>
      <div className="v3-tool-note"><LockKeyhole size={17} /><span>Каждое действие с системными файлами, службами или реестром должно запускаться только после явного подтверждения. Пока инструменты не подключены к операциям Windows.</span></div>
    </div>
  );
}
