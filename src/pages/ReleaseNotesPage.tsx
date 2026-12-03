import { memo } from "react";
import { motion } from "framer-motion";
import {
  Activity, Check, Clock3, Code2, Cpu, Database, Gauge, History,
  Rocket, ShieldCheck, Sparkles, Wrench,
} from "lucide-react";
import { APP_CODENAME, APP_VERSION, releases } from "../config/releases";

const statusLabels = {
  released: "ВЫПУЩЕНО",
  "in-development": "В РАБОТЕ",
  planned: "В ПЛАНАХ",
} as const;

const releaseIcons = [Rocket, ShieldCheck, Activity, Wrench, Sparkles, Cpu];

function ReleaseNotesPageComponent() {
  return (
    <div className="release-page">
      <section className="release-hero">
        <div className="release-hero-grid" />
        <div className="release-hero-orb"><Code2 size={34} /></div>
        <div className="release-hero-copy">
          <span className="release-kicker"><Sparkles size={13} /> DEVELOPMENT LOG</span>
          <h2>Каждая версия —<br /><span>новая глава.</span></h2>
          <p>История развития XEON HUB, заметные изменения и следующие этапы проекта.</p>
          <div className="release-current">
            <span className="release-current-version">v{APP_VERSION}</span>
            <span><strong>{APP_CODENAME}</strong><small>ТЕКУЩАЯ ВЕРСИЯ</small></span>
            <span className="release-current-check"><Check size={15} /> АКТУАЛЬНО</span>
          </div>
        </div>
        <div className="release-hero-watermark">XH</div>
      </section>

      <div className="release-section-heading">
        <div><span className="section-kicker">CHANGELOG</span><h3>Журнал обновлений</h3></div>
        <span className="release-count">{releases.length} ВЕРСИЙ</span>
      </div>

      <div className="release-timeline">
        {releases.map((release, index) => {
          const Icon = releaseIcons[index] ?? History;
          const isCurrent = release.version === APP_VERSION;
          return (
            <motion.article
              className={`release-entry ${isCurrent ? "release-entry-current" : ""}`}
              key={release.version}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.07, duration: 0.35 }}
            >
              <div className="release-entry-rail">
                <span className="release-entry-node"><Icon size={17} /></span>
                {index !== releases.length - 1 && <span className="release-entry-line" />}
              </div>
              <div className="release-entry-card">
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
                {isCurrent && <div className="release-entry-footer"><span><Gauge size={14} /> ТЕКУЩАЯ СБОРКА</span><span>XEON HUB</span></div>}
              </div>
            </motion.article>
          );
        })}
      </div>

      <div className="release-roadmap-note">
        <div><Database size={18} /></div>
        <p><strong>Как устроены версии</strong><span>2.2–2.4 — последовательные промежуточные этапы. После них выйдет крупная версия 3.0.0. Состав будущих релизов может уточняться по мере разработки.</span></p>
      </div>
    </div>
  );
}
export const ReleaseNotesPage = memo(ReleaseNotesPageComponent);
