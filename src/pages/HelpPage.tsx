import { CircleHelp } from "lucide-react";

export function HelpPage() {
  return (
              <div className="placeholder-panel">
                <div className="placeholder-orbit">
                  <div className="placeholder-icon">
                    <CircleHelp size={28} />
                  </div>
                </div>

                <span className="section-kicker">ИНФОРМАЦИЯ О ПРОЕКТЕ</span>
                <h2>XEON HUB V2.0</h2>

                <p>
                  Персональный центр управления Windows. Сейчас проект
                  находится на этапе формирования интерфейса и
                  архитектурного фундамента. Функции будут подключаться
                  постепенно.
                </p>

                <div className="placeholder-status">
                  <span />
                  ВЕРСИЯ 2.0.0
                </div>
              </div>
  );
}
