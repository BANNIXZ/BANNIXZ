import { motion } from "framer-motion";
import { ShieldCheck } from "lucide-react";
import { windowsTools } from "../config/modules";

export function WindowsPage() {
  return (
              <div className="settings-page">
                <section className="settings-section">
                  <div className="settings-section-heading">
                    <div className="settings-card-icon">
                      <ShieldCheck size={20} />
                    </div>
                    <div>
                      <h2>Обслуживание Windows</h2>
                      <p>
                        Системные инструменты XEON HUB. Модули будут подключены
                        к безопасным системным операциям.
                      </p>
                    </div>
                  </div>

                  <div className="module-grid">
                    {windowsTools.map((tool, index) => {
                      const Icon = tool.icon;
                      return (
                        <motion.div
                          className="module-card"
                          key={tool.title}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: index * 0.06 }}
                        >
                          <div className="module-icon">
                            <Icon size={22} />
                          </div>
                          <div className="module-copy">
                            <strong>{tool.title}</strong>
                            <span>{tool.description}</span>
                            <small>{tool.status}</small>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </section>

                <section className="foundation-strip">
                  <div className="foundation-icon">
                    <ShieldCheck size={20} />
                  </div>
                  <div className="foundation-copy">
                    <strong>Безопасность системных операций</strong>
                    <span>
                      Перед выполнением изменений будут предусмотрены
                      подтверждение действий и защита важных настроек.
                    </span>
                  </div>
                  <span className="foundation-status">
                    <i />
                    ПОДГОТОВКА
                  </span>
                </section>
              </div>
  );
}
