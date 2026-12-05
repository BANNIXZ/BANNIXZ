import { memo } from "react";
import { motion } from "framer-motion";
import {
  Activity, Check, ChevronDown, Clock3, Code2, Cpu, Database, Gauge, History,
  Rocket, ShieldCheck, Sparkles, Wrench,
} from "lucide-react";
import { APP_CODENAME, APP_VERSION, releases } from "../config/releases";

const statusLabels = {
  released: "ВЫПУЩЕНО",
  "in-development": "В РАБОТЕ",
  planned: "В ПЛАНАХ",
} as const;

const releaseIcons = [Rocket, ShieldCheck, Activity, Wrench, Sparkles, Cpu];

// Release patches are nested in their main version instead of appearing as separate timeline rows.
const totalVersions = releases.reduce(
  (total, release) => total + 1 + (release.patches?.length ?? 0),
  0
);

function ReleaseNotesPageComponent() {
  return (
    <div className="release-page">
      <section className="release-hero">
        <div className="release-hero-grid" />
        <div className="release-hero-orb"><Code2 size={34} /></div>
        <div className="release-hero-copy">
          <h2>История обновлений</h2>
          <p>Версии и изменения XEON HUB.</p>
          <div className="release-current">
            <span className="release-current-version">v{APP_VERSION}</span>
            <span><strong>{APP_CODENAME}</strong><small>ТЕКУЩАЯ СБОРКА</small></span>
          </div>
        </div>
        <div className="release-hero-watermark">XH</div>
      </section>

      <div className="release-section-heading">
        <div><h3>Журнал обновлений</h3></div>
        <span className="release-count">{totalVersions} ВЕРСИЙ</span>
      </div>

      <div className="release-timeline">
        {releases.map((release, index) => {
          const Icon = releaseIcons[index] ?? History;
          const isCurrent = release.version === APP_VERSION;
          const hasPatches = Boolean(release.patches?.length);
          const currentPatch = release.patches?.some(
            (patch) => patch.version === APP_VERSION
          ) ?? false;

          return (
            <motion.article
              className={`release-entry ${isCurrent ? "release-entry-current" : ""}`}
              key={release.version}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05, duration: 0.28 }}
            >
              <div className="release-entry-rail">
                <span className="release-entry-node"><Icon size={17} /></span>
                {index !== releases.length - 1 && <span className="release-entry-line" />}
              </div>

              <div className={`release-entry-card ${currentPatch ? "release-entry-has-current-patch" : ""}`}>
                <div className="release-entry-top">
                  <div className="release-version-block">
                    <span className="release-version">v{release.version}</span>
                    <span className="release-codename">{release.codename}</span>
                  </div>
                  <span className={`release-status release-status-${release.status}`}>
                    <i /> {statusLabels[release.status]}
                  </span>
                </div>

                <p className="release-summary">{release.summary}</p>
                <div className="release-entry-meta"><Clock3 size={13} /> {release.date}</div>

                <div className="release-highlights">
                  {release.highlights.map((item) => (
                    <div className="release-highlight" key={item}>
                      <span><Check size={12} /></span>{item}
                    </div>
                  ))}
                </div>

                {hasPatches && (
                  <details className="release-patches" open={currentPatch}>
                    <summary className="release-patches-toggle">
                      <ChevronDown size={16} />
                      <span>Подверсии и исправления</span>
                      <small>{release.patches!.length}</small>
                    </summary>

                    <div className="release-patches-list">
                      {release.patches!.map((patch) => {
                        const patchIsCurrent = patch.version === APP_VERSION;
                        return (
                          <section
                            className={`release-patch-card ${patchIsCurrent ? "release-patch-current" : ""}`}
                            key={patch.version}
                          >
                            <div className="release-entry-top">
                              <div className="release-version-block">
                                <span className="release-version">v{patch.version}</span>
                                <span className="release-codename">{patch.codename}</span>
                              </div>
                              <span className={`release-status release-status-${patch.status}`}>
                                <i /> {statusLabels[patch.status]}
                              </span>
                            </div>
                            <p className="release-summary">{patch.summary}</p>
                            <div className="release-entry-meta"><Clock3 size={13} /> {patch.date}</div>
                            <div className="release-highlights">
                              {patch.highlights.map((item) => (
                                <div className="release-highlight" key={item}>
                                  <span><Check size={12} /></span>{item}
                                </div>
                              ))}
                            </div>
                            {patchIsCurrent && (
                              <div className="release-entry-footer">
                                <span><Gauge size={14} /> ТЕКУЩАЯ ТЕСТОВАЯ СБОРКА</span>
                                <span>XEON HUB</span>
                              </div>
                            )}
                          </section>
                        );
                      })}
                    </div>
                  </details>
                )}

                {isCurrent && (
                  <div className="release-entry-footer">
                    <span><Gauge size={14} /> ТЕКУЩАЯ СБОРКА</span>
                    <span>XEON HUB</span>
                  </div>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      <div className="release-roadmap-note">
        <div><Database size={18} /></div>
        <p><strong>Версии</strong><span>Исправления выпускаются внутри основной версии: например, v2.1.1 находится в группе v2.1. Следующие этапы — 2.2, 2.3, 2.4 и 3.0.</span></p>
      </div>
    </div>
  );
}

export const ReleaseNotesPage = memo(ReleaseNotesPageComponent);
