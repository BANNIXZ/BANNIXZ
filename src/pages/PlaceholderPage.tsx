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

                <h2>{title}</h2>

                <p>
                  Раздел «{title}» пока в разработке. Инструменты и настройки
                  появятся здесь после проверки.
                </p>

                <div className="placeholder-status">
                  <span />
                  В РАЗРАБОТКЕ
                </div>
              </div>
  );
}
