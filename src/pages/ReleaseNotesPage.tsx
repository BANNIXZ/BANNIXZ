import { memo } from "react";
import { Activity, Check, ChevronDown, Clock3, Cpu, Database, Gauge, History, Rocket, ShieldCheck, Sparkles, Wrench } from "lucide-react";
import { APP_VERSION, releases as releaseData } from "../config/releases";

const statusLabels = {
  released: "ВЫПУЩЕНО",
  "in-development": "В РАБОТЕ",
  planned: "В ПЛАНАХ",
} as const;

const releaseIcons = [Rocket, ShieldCheck, Activity, Wrench, Sparkles, Cpu];
const totalVersions = releaseData.reduce(
  (total, release) => total + 1 + (release.patches?.length ?? 0),
  0
);

function ReleaseNotesPageComponent() {
  return (
    <div className="v3-release-page">
      <section className="v3-release-hero">
        <span className="v3-release-hero-icon"><History size={22} /></span>
        <div>
          <span className="v3-section-overline">BUILD HISTORY</span>
          <h2>История BANNIXZ HUB</h2>
          <p>Выпуски, изменения архитектуры и исправления.</p>
        </div>
        <div className="v3-release-current">
          <small>ТЕКУЩАЯ ВЕРСИЯ</small>
          <strong>V{APP_VERSION}</strong>
          <i />
        </div>
      </section>
      <div className="v3-release-heading">
        <div>
          <span className="v3-section-overline">CHANGELOG</span>
          <h3>Журнал изменений</h3>
        </div>
        <span>{totalVersions.toString().padStart(2, "0")} ВЕРСИЙ</span>
      </div>

      <div className="v3-release-list">
        {releaseData.map((release, index) => {
          const Icon = releaseIcons[index] ?? History;
          const isCurrent = release.version === APP_VERSION;
          const patches = release.patches ?? [];
          return (
            <article className={`v3-release-entry ${isCurrent ? "is-current" : ""}`} key={release.version}>
              <div className="v3-release-rail">
                <span><Icon size={16} /></span>
                {index < releaseData.length - 1 && <i />}
              </div>
              <div className="v3-release-card">
                <div className="v3-release-card-top">
                  <div>
                    <span className="v3-release-version">V{release.version}</span>
                    <span className="v3-release-date"><Clock3 size={12} /> {release.date}</span>
                  </div>
                  <span className={`v3-release-status status-${release.status}`}>
                    <i />
                    {statusLabels[release.status]}
                  </span>
                </div>
                <p className="v3-release-summary">{release.summary}</p>
                <div className="v3-release-highlights">
                  {release.highlights.map((item) => (
                    <div key={item}><Check size={13} /><span>{item}</span></div>
                  ))}
                </div>
                {patches.length > 0 && (
                  <details className="v3-release-patches" open={patches.some((patch) => patch.version === APP_VERSION)}>
                    <summary>
                      <ChevronDown size={15} />
                      <span>Патчи и исправления</span>
                      <small>{patches.length}</small>
                    </summary>
                    <div className="v3-release-patch-list">
                      {patches.map((patch) => (
                        <section className="v3-release-patch" key={patch.version}>
                          <div className="v3-release-card-top">
                            <div>
                              <span className="v3-release-version">V{patch.version}</span>
                              <span className="v3-release-date"><Clock3 size={12} /> {patch.date}</span>
                            </div>
                            <span className={`v3-release-status status-${patch.status}`}>
                              <i />
                              {statusLabels[patch.status]}
                            </span>
                          </div>
                          <p className="v3-release-summary">{patch.summary}</p>
                          <div className="v3-release-highlights">
                            {patch.highlights.map((item) => (
                              <div key={item}><Check size={13} /><span>{item}</span></div>
                            ))}
                          </div>
                        </section>
                      ))}
                    </div>
                  </details>
                )}
                {isCurrent && (
                  <div className="v3-release-current-label">
                    <Gauge size={13} /> АКТИВНАЯ ВЕТКА V{APP_VERSION}
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
      <div className="v3-release-note">
        <span><Database size={16} /></span>
        <p>
          <strong>Правила версий</strong>
          <small>
            Исправления получают третий номер: V3.0.1. Новые функции — второй: V3.1. Новое поколение начинается с V4.0.
          </small>
        </p>
      </div>
    </div>
  );
}

export const ReleaseNotesPage = memo(ReleaseNotesPageComponent);