import type { LucideIcon } from "lucide-react";

 type Props = { title: string; Icon: LucideIcon };

export function PlaceholderPage({ title, Icon }: Props) {
  return (
              <div className="placeholder-panel">
                <div className="placeholder-orbit">
                  <div className="placeholder-icon">
                    <Icon size={28} />
                  </div>
                </div>

                <span className="section-kicker">МОДУЛЬ XEON HUB</span>
                <h2>{title}</h2>

                <p>
                  Раздел уже включён в структуру приложения. Здесь появится
                  полноценный модуль с собственными инструментами,
                  настройками и безопасным взаимодействием с системой.
                </p>

                <div className="placeholder-status">
                  <span />
                  МОДУЛЬ · В РАЗРАБОТКЕ
                </div>
              </div>
  );
}
