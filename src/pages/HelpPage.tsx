import { memo } from "react";
import { Activity, CircleHelp, Command, Database, History, ShieldCheck } from "lucide-react";
import { APP_VERSION } from "../config/releases";

function HelpPageComponent() {
  return (
    <div className="v3-tool-page">
      <section className="v3-tool-intro">
        <span className="v3-tool-intro-icon"><CircleHelp size={23} /></span>
        <div>
          <h2>BANNIXZ HUB V{APP_VERSION}</h2>
          <p>
            Локальный центр управления компьютером. Мониторинг и системные данные обрабатываются на устройстве через приложение и его системные модули.
          </p>
        </div>
      </section>
      <div className="v3-help-grid">
        <section className="v3-help-card">
          <h3><Command size={15} /> Быстрые команды</h3>
          <div className="v3-shortcut-row"><span>Открыть поиск по разделам</span><kbd>CTRL K</kbd></div>
          <div className="v3-shortcut-row"><span>Перейти к настройкам</span><kbd>CTRL ,</kbd></div>
          <div className="v3-shortcut-row"><span>Закрыть активную панель</span><kbd>ESC</kbd></div>
        </section>
        <section className="v3-help-card">
          <h3><Activity size={15} /> Мониторинг</h3>
          <p>
            Частота опроса задаётся в настройках. Режимы: 500, 700, 1000 и 1500 мс. Частота обновления интерфейса не гарантирует такую же скорость чтения каждого аппаратного датчика.
          </p>
        </section>
        <section className="v3-help-card">
          <h3><Database size={15} /> Источники данных</h3>
          <p>
            Значения поступают от нативных системных модулей. Температурные поля могут оставаться пустыми, если оборудование или драйвер не предоставляет соответствующий датчик.
          </p>
        </section>
        <section className="v3-help-card">
          <h3><History size={15} /> История версий</h3>
          <p>
            Список изменений и предыдущие выпуски доступны в разделе «Журнал обновлений».
          </p>
        </section>
      </div>
      <div className="v3-help-foot">
        <ShieldCheck size={15} /> ЛОКАЛЬНЫЙ РЕЖИМ <span>·</span> ИНТЕРФЕЙС BANNIXZ HUB V{APP_VERSION}
      </div>
    </div>
  );
}

export const HelpPage = memo(HelpPageComponent);