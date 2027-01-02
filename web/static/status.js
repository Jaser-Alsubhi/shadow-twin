(async () => {
  const began = performance.now(), row = (name, say, good) => { const li = make("li", "", good ? "" : "bad"); li.append(make("b", name), make("span", say)); return li; };
  try {
    const [h, s] = await Promise.all([ask("/health"), ask("/api/status")]), rows = [row(t("The website", "الموقع"), t(`Answered in ${((performance.now() - began) / 1000).toFixed(1)} seconds`, `أجاب في ${((performance.now() - began) / 1000).toFixed(1)} ثانية`), true), row(t("The old COBOL program", "برنامج COBOL القديم"), h.ok ? t("Answers", "يجيب") : t("Does not answer", "لا يجيب"), h.ok), row(t("Rebuilt program", "البرنامج الجديد"), h.twin === "agent" ? t("Loaded", "جاهز") : t("Using the simple method instead", "تعمل الطريقة البسيطة بدلاً منه"), h.twin === "agent"), row(t("Faults in the last hour", "أعطال الساعة الأخيرة"), h.faults ? String(h.faults) : t("None", "لا شيء"), !h.faults), row(t("Test runs finished", "تجارب منتهية"), t(`${s.runs} of ${s.planned}`, `${s.runs} من ${s.planned}`), true)];
    $("parts").replaceChildren(...rows);
    $("sum").textContent = rows.some((r) => r.className) ? t("Something is wrong", "هناك خلل") : t("Everything is working", "كل شيء يعمل");
  } catch { $("sum").textContent = t("We cannot reach our own server", "لا يمكننا الوصول إلى خادمنا"); }
})();
