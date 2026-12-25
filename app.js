(() => {
  "use strict";

  /* ==========================================================================
     0. CẤU HÌNH MẶC ĐỊNH (Chỉnh sửa thói quen & lịch tập tại đây)
     Quy ước thứ của JavaScript Date.getDay():
       0 = Chủ Nhật | 1 = Thứ 2 | 2 = Thứ 3 | 3 = Thứ 4
       4 = Thứ 5    | 5 = Thứ 6 | 6 = Thứ 7
     ========================================================================== */
  const DEFAULT_SCHEDULE_CONFIG = {
    everydayHabits: [
      {
        key: "habit_ielts",
        text: "Luyện IELTS (30–45p từ vựng / Reading / Listening)"
      },
      {
        key: "habit_math_physics",
        text: "Ôn tập Toán - Lý hoặc giải đề VACT"
      },
      {
        key: "habit_review",
        text: "Tổng kết bài vở & chuẩn bị lịch ngày mai (10p)"
      }
    ],

    // Thứ 3 (2), Thứ 4 (3), Thứ 6 (5), Thứ 7 (6)
    gymDays: [2, 3, 5, 6],
    gymHabitText: "Tập Gym (Upper/Lower Split - Hypertrophy & Stamina)",
    restHabitText: "Nghỉ hồi phục / Giãn cơ nhẹ",

    initialMITs: [
      {
        text: "Hoàn thành 1 đề luyện Toán / VACT",
        category: "study",
        priority: "high"
      },
      {
        text: "Luyện bài tập Vật Lý chuyên đề",
        category: "study",
        priority: "high"
      },
      {
        text: "Thực hành IELTS Writing / Speaking",
        category: "english",
        priority: "medium"
      }
    ]
  };

  /* ==========================================================================
     1. CONSTANTS & LABELS
     ========================================================================== */
  const STORAGE_KEY = "dailyflow_state_v3";
  const LEGACY_STORAGE_KEY = "dailyflow_state_v2";
  const THEME_KEY = "dailyflow_theme_v2";
  const SYNC_ID_KEY = "dailyflow_sync_id_v1";
  const NOTIFY_PREF_KEY = "dailyflow_notify_v1";
  const DEFAULT_TITLE = "DailyFlow — Quản lý thời gian & Kỷ luật mỗi ngày";
  const RING_CIRCUMFERENCE = 2 * Math.PI * 96;
  const HOURS = Array.from({ length: 18 }, (_, i) => `${String(i + 6).padStart(2, "0")}:00`);

  const WEEKDAY_NAMES = ["Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ Nhật"];
  const WEEKDAY_SHORT = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

  const CATEGORY_META = {
    study: { label: "Học tập", className: "cat-study" },
    exam: { label: "IELTS/VACT", className: "cat-exam" },
    english: { label: "Tiếng Anh", className: "cat-english" },
    workout: { label: "Tập luyện", className: "cat-workout" },
    personal: { label: "Cá nhân", className: "cat-personal" }
  };

  const PRIORITY_META = {
    high: { label: "Cao", className: "prio-high" },
    medium: { label: "Trung bình", className: "prio-medium" },
    low: { label: "Thấp", className: "prio-low" }
  };

  const POMO_MODES = {
    focus25: { label: "Tập trung 25p", minutes: 25, isFocus: true },
    focus50: { label: "Giải đề 50p", minutes: 50, isFocus: true },
    short5: { label: "Nghỉ ngắn 5p", minutes: 5, isFocus: false },
    long15: { label: "Nghỉ dài 15p", minutes: 15, isFocus: false }
  };

  /* ==========================================================================
     2. DATE & WEEK UTILITIES
     ========================================================================== */
  function getDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function parseDateKey(key) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(key || ""))) return null;
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function getYesterdayKey(date = new Date()) {
    const d = new Date(date);
    d.setDate(d.getDate() - 1);
    return getDateKey(d);
  }

  function formatDisplayDate(date = new Date()) {
    return date.toLocaleDateString("vi-VN", {
      weekday: "long",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    });
  }

  function formatDDMM(date) {
    const d = String(date.getDate()).padStart(2, "0");
    const m = String(date.getMonth() + 1).padStart(2, "0");
    return `${d}/${m}`;
  }

  function formatShortScheduleBadge(dateKey, timeBlock) {
    const parts = [];
    if (dateKey) {
      const dt = parseDateKey(dateKey);
      if (dt) {
        const idx = (dt.getDay() + 6) % 7;
        parts.push(`${WEEKDAY_SHORT[idx]} ${formatDDMM(dt)}`);
      }
    }
    if (timeBlock) parts.push(timeBlock);
    return parts.join(" · ");
  }

  function getWeekDates(weekOffset = 0, baseDate = new Date()) {
    const todayKey = getDateKey(baseDate);
    const monday = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
    const diffToMon = (monday.getDay() + 6) % 7;
    monday.setDate(monday.getDate() - diffToMon + weekOffset * 7);

    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const key = getDateKey(d);
      return {
        date: d,
        key,
        dayOfWeek: d.getDay(),
        name: WEEKDAY_NAMES[i],
        shortName: WEEKDAY_SHORT[i],
        ddmm: formatDDMM(d),
        isToday: key === todayKey,
        isGym: DEFAULT_SCHEDULE_CONFIG.gymDays.includes(d.getDay())
      };
    });
  }

  function uid() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2700);
  }

  /* ==========================================================================
     3. DAY-OF-WEEK LOGIC MODULE
     ========================================================================== */
  const DaySchedule = {
    isGymDay(date = new Date()) {
      return DEFAULT_SCHEDULE_CONFIG.gymDays.includes(date.getDay());
    },

    getWorkoutHabitText(date = new Date()) {
      return this.isGymDay(date)
        ? DEFAULT_SCHEDULE_CONFIG.gymHabitText
        : DEFAULT_SCHEDULE_CONFIG.restHabitText;
    },

    getDayModeBadge(date = new Date()) {
      if (this.isGymDay(date)) {
        return { text: "🏋️ Ngày tập Gym (T3/T4/T6/T7)", isGym: true };
      }
      return { text: "🧘 Ngày hồi phục / Giãn cơ (T2/T5/CN)", isGym: false };
    },

    buildDefaultHabits(date = new Date()) {
      const list = DEFAULT_SCHEDULE_CONFIG.everydayHabits.map((item) => ({
        id: item.key,
        text: item.text,
        done: false,
        isSmart: false
      }));
      list.push({
        id: "habit_smart_workout",
        text: this.getWorkoutHabitText(date),
        done: false,
        isSmart: true
      });
      return list;
    },

    syncSmartHabit(habits, date = new Date()) {
      const expectedText = this.getWorkoutHabitText(date);
      let found = false;
      const updated = habits.map((h) => {
        if (h.id === "habit_smart_workout" || h.isSmart) {
          found = true;
          return { ...h, id: "habit_smart_workout", text: expectedText, isSmart: true };
        }
        return h;
      });
      if (!found) {
        updated.push({
          id: "habit_smart_workout",
          text: expectedText,
          done: false,
          isSmart: true
        });
      }
      return updated;
    }
  };

  /* ==========================================================================
     4. LOCALSTORAGE MODULE (Offline-First)
     ========================================================================== */
  const Storage = {
    loadState() {
      try {
        const rawV3 = localStorage.getItem(STORAGE_KEY);
        if (rawV3) return JSON.parse(rawV3);
        const rawV2 = localStorage.getItem(LEGACY_STORAGE_KEY);
        if (rawV2) return JSON.parse(rawV2);
        return null;
      } catch {
        return null;
      }
    },

    saveState(data) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch {
        // Ignore storage quota errors
      }
    },

    loadTheme() {
      const saved = localStorage.getItem(THEME_KEY);
      return saved === "light" || saved === "dark" ? saved : "dark";
    },

    saveTheme(theme) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // Ignore
      }
    },

    loadSyncId() {
      try {
        return localStorage.getItem(SYNC_ID_KEY) || "";
      } catch {
        return "";
      }
    },

    saveSyncId(id) {
      try {
        if (id) localStorage.setItem(SYNC_ID_KEY, id);
        else localStorage.removeItem(SYNC_ID_KEY);
      } catch {
        // Ignore
      }
    },

    loadNotifyPref() {
      try {
        return localStorage.getItem(NOTIFY_PREF_KEY) === "on";
      } catch {
        return false;
      }
    },

    saveNotifyPref(enabled) {
      try {
        localStorage.setItem(NOTIFY_PREF_KEY, enabled ? "on" : "off");
      } catch {
        // Ignore
      }
    }
  };

  /* ==========================================================================
     5. STATE MANAGEMENT MODULE
     ========================================================================== */
  let activeTodoFilter = "all";
  let openQuickAddDate = null;

  function createInitialState(now = new Date()) {
    const todayKey = getDateKey(now);
    const week = getWeekDates(0, now);
    const isGym = DaySchedule.isGymDay(now);

    const tuesdayKey = week[1].key;
    const thursdayKey = week[3].key;
    const saturdayKey = week[5].key;

    return {
      updatedAt: Date.now(),
      currentDate: todayKey,
      streak: 0,
      lastHabitStreakDate: null,
      celebratedDate: null,
      plannerView: "week",
      weekOffset: 0,
      selectedDate: todayKey,
      mits: DEFAULT_SCHEDULE_CONFIG.initialMITs.map((m) => ({
        id: uid(),
        text: m.text,
        category: m.category,
        priority: m.priority,
        done: false
      })),
      habits: DaySchedule.buildDefaultHabits(now),
      todos: [
        {
          id: uid(),
          text: "Ca học chính khóa trên lớp",
          category: "study",
          priority: "high",
          scheduledDate: todayKey,
          timeBlock: "07:00",
          done: false
        },
        {
          id: uid(),
          text: "Luyện Reading & từ vựng IELTS (30–45p)",
          category: "exam",
          priority: "medium",
          scheduledDate: todayKey,
          timeBlock: "14:00",
          done: false
        },
        {
          id: uid(),
          text: isGym
            ? "Tập Gym — Upper/Lower Split"
            : "Giãn cơ nhẹ & hồi phục cơ bắp",
          category: "workout",
          priority: "high",
          scheduledDate: todayKey,
          timeBlock: "17:00",
          done: false
        },
        {
          id: uid(),
          text: "Ca tự học tối: Giải đề Toán - Lý / VACT",
          category: "study",
          priority: "high",
          scheduledDate: todayKey,
          timeBlock: "20:00",
          done: false
        },
        {
          id: uid(),
          text: "Ôn chuyên đề Dao động & Sóng (Vật Lý)",
          category: "study",
          priority: "medium",
          scheduledDate: tuesdayKey !== todayKey ? tuesdayKey : thursdayKey,
          timeBlock: "19:00",
          done: false
        },
        {
          id: uid(),
          text: "Full Mock Test VACT / IELTS cuối tuần",
          category: "exam",
          priority: "high",
          scheduledDate: saturdayKey,
          timeBlock: "08:00",
          done: false
        },
        {
          id: uid(),
          text: "Tổng hợp từ vựng IELTS Task 2 (kéo vào lịch)",
          category: "exam",
          priority: "low",
          scheduledDate: "",
          timeBlock: "",
          done: false
        }
      ],
      history: {},
      timer: {
        mode: "focus25",
        durationSec: 25 * 60,
        remainingSec: 25 * 60,
        isRunning: false,
        endTime: null,
        sessionsToday: 0
      }
    };
  }

  function sanitizeImportedState(raw) {
    const fallback = createInitialState();
    if (!raw || typeof raw !== "object") return fallback;
    const todayKey = getDateKey();

    const safeMits = Array.isArray(raw.mits)
      ? raw.mits
          .slice(0, 3)
          .map((m) => ({
            id: typeof m.id === "string" ? m.id : uid(),
            text: String(m.text || "").trim(),
            category: CATEGORY_META[m.category] ? m.category : "study",
            priority: PRIORITY_META[m.priority] ? m.priority : "high",
            done: Boolean(m.done)
          }))
          .filter((m) => m.text)
      : fallback.mits;

    const safeHabits = Array.isArray(raw.habits)
      ? raw.habits
          .map((h) => ({
            id: typeof h.id === "string" ? h.id : uid(),
            text: String(h.text || "").trim(),
            done: Boolean(h.done),
            isSmart: Boolean(h.isSmart)
          }))
          .filter((h) => h.text)
      : fallback.habits;

    const safeTodos = Array.isArray(raw.todos)
      ? raw.todos
          .map((t) => {
            const validTime = HOURS.includes(t.timeBlock) ? t.timeBlock : "";
            let validDate = parseDateKey(t.scheduledDate) ? t.scheduledDate : "";
            if (!validDate && validTime) validDate = todayKey;

            return {
              id: typeof t.id === "string" ? t.id : uid(),
              text: String(t.text || "").trim(),
              category: CATEGORY_META[t.category] ? t.category : "study",
              priority: PRIORITY_META[t.priority] ? t.priority : "medium",
              scheduledDate: validDate,
              timeBlock: validTime,
              done: Boolean(t.done)
            };
          })
          .filter((t) => t.text)
      : fallback.todos;

    const rawTimer = raw.timer && typeof raw.timer === "object" ? raw.timer : {};
    const mode = POMO_MODES[rawTimer.mode] ? rawTimer.mode : "focus25";
    const durationSec =
      Number.isFinite(rawTimer.durationSec) && rawTimer.durationSec >= 60
        ? Math.floor(rawTimer.durationSec)
        : POMO_MODES[mode].minutes * 60;
    const remainingSec =
      Number.isFinite(rawTimer.remainingSec) && rawTimer.remainingSec >= 0
        ? Math.floor(rawTimer.remainingSec)
        : durationSec;

    return {
      updatedAt: Number.isFinite(raw.updatedAt) ? raw.updatedAt : Date.now(),
      currentDate: parseDateKey(raw.currentDate) ? raw.currentDate : fallback.currentDate,
      streak: Number.isFinite(raw.streak) && raw.streak >= 0 ? Math.floor(raw.streak) : 0,
      lastHabitStreakDate:
        typeof raw.lastHabitStreakDate === "string" ? raw.lastHabitStreakDate : null,
      celebratedDate: typeof raw.celebratedDate === "string" ? raw.celebratedDate : null,
      plannerView: raw.plannerView === "day" ? "day" : "week",
      weekOffset: Number.isFinite(raw.weekOffset) ? Math.trunc(raw.weekOffset) : 0,
      selectedDate: parseDateKey(raw.selectedDate) ? raw.selectedDate : todayKey,
      mits: safeMits,
      habits: DaySchedule.syncSmartHabit(safeHabits),
      todos: safeTodos,
      history: raw.history && typeof raw.history === "object" ? { ...raw.history } : {},
      timer: {
        mode,
        durationSec,
        remainingSec,
        isRunning: Boolean(rawTimer.isRunning),
        endTime: Number.isFinite(rawTimer.endTime) ? rawTimer.endTime : null,
        sessionsToday:
          Number.isFinite(rawTimer.sessionsToday) && rawTimer.sessionsToday >= 0
            ? Math.floor(rawTimer.sessionsToday)
            : 0
      }
    };
  }

  let state = (() => {
    const saved = Storage.loadState();
    return saved ? sanitizeImportedState(saved) : createInitialState();
  })();

  const StateManager = {
    getNonNegotiablesStats() {
      const total = state.mits.length + state.habits.length;
      const done =
        state.mits.filter((m) => m.done).length +
        state.habits.filter((h) => h.done).length;
      const pct = total === 0 ? 0 : Math.round((done / total) * 100);
      return { total, done, pct };
    },

    getHabitsStats() {
      const total = state.habits.length;
      const done = state.habits.filter((h) => h.done).length;
      const pct = total === 0 ? 0 : Math.round((done / total) * 100);
      return { total, done, pct };
    },

    rolloverIfNewDay(now = new Date()) {
      const todayKey = getDateKey(now);
      if (state.currentDate === todayKey) {
        state.habits = DaySchedule.syncSmartHabit(state.habits, now);
        return false;
      }

      const prevStats = this.getNonNegotiablesStats();
      state.history[state.currentDate] = prevStats.pct;

      const yesterdayKey = getYesterdayKey(now);
      if (state.lastHabitStreakDate !== yesterdayKey) {
        state.streak = 0;
      }

      state.habits = DaySchedule.syncSmartHabit(
        state.habits.map((h) => ({ ...h, done: false })),
        now
      );

      state.currentDate = todayKey;
      state.selectedDate = todayKey;
      state.weekOffset = 0;
      state.celebratedDate = null;
      state.timer.sessionsToday = 0;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      return true;
    },

    evaluateDailyDiscipline() {
      const todayKey = getDateKey();
      const nonNeg = this.getNonNegotiablesStats();
      const habits = this.getHabitsStats();

      state.history[todayKey] = nonNeg.pct;

      if (habits.total > 0 && habits.pct === 100) {
        if (state.lastHabitStreakDate !== todayKey) {
          state.streak += 1;
          state.lastHabitStreakDate = todayKey;
          if (nonNeg.pct < 100) {
            showToast(`🔥 Chuỗi kỷ luật tăng lên ${state.streak} ngày!`);
          }
        }
      } else if (state.lastHabitStreakDate === todayKey) {
        state.streak = Math.max(0, state.streak - 1);
        state.lastHabitStreakDate = null;
      }

      if (nonNeg.total > 0 && nonNeg.pct === 100) {
        if (state.celebratedDate !== todayKey) {
          state.celebratedDate = todayKey;
          Confetti.burst();
          showToast("🎉 Xuất sắc! Bạn đã hoàn thành 100% Daily Non-Negotiables hôm nay!");
          Notifications.send(
            "DailyFlow — Hoàn thành 100% kỷ luật!",
            `Tuyệt vời! Chuỗi ngày liên tiếp của bạn hiện là ${state.streak} ngày.`
          );
        }
      }
    },

    reorderTask(draggedId, targetId, insertAfter = false) {
      if (!draggedId || !targetId || draggedId === targetId) return false;
      const fromIdx = state.todos.findIndex((t) => t.id === draggedId);
      const targetIdxInitial = state.todos.findIndex((t) => t.id === targetId);
      if (fromIdx === -1 || targetIdxInitial === -1) return false;

      const [moved] = state.todos.splice(fromIdx, 1);
      const newTargetIdx = state.todos.findIndex((t) => t.id === targetId);
      const insertAt = insertAfter ? newTargetIdx + 1 : newTargetIdx;
      state.todos.splice(insertAt, 0, moved);
      return true;
    },

    nudgeTaskOrder(taskId, direction) {
      const idx = state.todos.findIndex((t) => t.id === taskId);
      if (idx === -1) return false;
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= state.todos.length) return false;
      const [item] = state.todos.splice(idx, 1);
      state.todos.splice(nextIdx, 0, item);
      return true;
    },

    moveTaskToDate(taskId, targetDate, targetCardId = null, insertAfter = false) {
      const task = state.todos.find((t) => t.id === taskId);
      if (!task) return;

      const prevDate = task.scheduledDate;
      task.scheduledDate = targetDate;

      if (targetCardId && targetCardId !== taskId) {
        this.reorderTask(taskId, targetCardId, insertAfter);
      }

      const dayInfo = formatShortScheduleBadge(targetDate, "");
      if (prevDate === targetDate && targetCardId) {
        showToast("Đã cập nhật thứ tự công việc.");
      } else {
        showToast(`Đã xếp "${task.text}" vào ${dayInfo}.`);
      }
      this.commit();
    },

    moveTaskToTimeSlot(taskId, targetDate, targetHour) {
      const task = state.todos.find((t) => t.id === taskId);
      if (!task) return;

      task.scheduledDate = targetDate;
      task.timeBlock = targetHour;

      if (targetHour) {
        showToast(`Đã xếp "${task.text}" lúc ${targetHour}.`);
      } else {
        showToast(`Đã gỡ khung giờ của "${task.text}".`);
      }
      this.commit();
    },

    commit(options = {}) {
      const { skipCloudPush = false } = options;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      Renderer.renderAll();
      if (!skipCloudPush) {
        CloudSync.schedulePush();
      }
    }
  };

  /* ==========================================================================
     6. FIREBASE FIRESTORE CLOUD SYNC MODULE (Real-time + Offline-First)
     ========================================================================== */
  const CloudSync = {
    db: null,
    syncId: Storage.loadSyncId(),
    clientId: uid(),
    unsubscribe: null,
    pushDebounceTimer: null,
    pendingPush: false,
    status: "offline",

    isConfigured() {
      const cfg = window.DAILYFLOW_FIREBASE_CONFIG;
      return Boolean(
        cfg &&
          typeof cfg.apiKey === "string" &&
          cfg.apiKey.trim().length > 0 &&
          typeof cfg.projectId === "string" &&
          cfg.projectId.trim().length > 0 &&
          typeof window.firebase !== "undefined" &&
          typeof window.firebase.firestore === "function"
      );
    },

    normalizeSyncId(raw) {
      return String(raw || "")
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, "")
        .slice(0, 48);
    },

    generateRandomId() {
      const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      const chunk = (n) =>
        Array.from({ length: n }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
      return `DF-${chunk(4)}-${chunk(4)}`;
    },

    setStatus(mode, detailText) {
      this.status = mode;
      const topDot = document.getElementById("sync-dot");
      const topLabel = document.getElementById("sync-status-label");
      const modalDot = document.getElementById("sync-modal-dot");
      const modalText = document.getElementById("sync-modal-status-text");

      const labelMap = {
        synced: "Đã đồng bộ",
        syncing: "Đang đồng bộ...",
        offline: "Chế độ Offline"
      };

      [topDot, modalDot].forEach((dot) => {
        if (!dot) return;
        dot.classList.remove("synced", "syncing", "offline");
        dot.classList.add(mode);
      });

      if (topLabel) topLabel.textContent = labelMap[mode] || labelMap.offline;
      if (modalText) {
        modalText.textContent =
          detailText ||
          (mode === "synced"
            ? `Đã đồng bộ thời gian thực với mã "${this.syncId}".`
            : mode === "syncing"
            ? `Đang đồng bộ dữ liệu với mã "${this.syncId}"...`
            : "Chế độ Offline — đang lưu cục bộ trên thiết bị này.");
      }
    },

    init() {
      const configWarning = document.getElementById("sync-config-warning");
      const hasConfig = this.isConfigured();
      if (configWarning) configWarning.hidden = hasConfig;

      if (hasConfig) {
        try {
          if (!window.firebase.apps.length) {
            window.firebase.initializeApp(window.DAILYFLOW_FIREBASE_CONFIG);
          }
          this.db = window.firebase.firestore();
          // Bật cache offline cho Firestore (an toàn nếu trình duyệt không hỗ trợ)
          this.db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
        } catch {
          this.db = null;
        }
      }

      // Lắng nghe trạng thái mạng để tự đồng bộ lại khi có kết nối
      window.addEventListener("online", () => {
        if (this.syncId && this.db) {
          this.setStatus("syncing", "Đã có mạng trở lại — đang đồng bộ...");
          if (this.pendingPush) this.pushNow();
          if (!this.unsubscribe) this.subscribe();
        }
      });

      window.addEventListener("offline", () => {
        this.setStatus("offline", "Mất kết nối mạng — dữ liệu vẫn lưu an toàn trên máy.");
      });

      this.syncModalUI();

      if (this.syncId && this.db && navigator.onLine) {
        this.subscribe();
      } else if (this.syncId && !hasConfig) {
        this.setStatus(
          "offline",
          `Đã lưu mã "${this.syncId}" (cần dán khóa Firebase vào firebase-config.js để đồng bộ).`
        );
      } else {
        this.setStatus("offline");
      }
    },

    syncModalUI() {
      const input = document.getElementById("sync-id-input");
      const disconnectBtn = document.getElementById("sync-disconnect-btn");
      if (input) input.value = this.syncId;
      if (disconnectBtn) disconnectBtn.hidden = !this.syncId;
    },

    connect(rawId) {
      const cleanId = this.normalizeSyncId(rawId);
      if (cleanId.length < 6) {
        showToast("Mã đồng bộ cần tối thiểu 6 ký tự (chữ cái, số, -, _).");
        return false;
      }

      this.syncId = cleanId;
      Storage.saveSyncId(cleanId);
      this.syncModalUI();

      if (!this.isConfigured() || !this.db) {
        this.setStatus(
          "offline",
          `Đã lưu mã "${cleanId}". Hãy dán cấu hình vào firebase-config.js để kích hoạt Cloud Sync.`
        );
        showToast(`Đã lưu mã "${cleanId}" (đang ở chế độ Offline).`);
        return true;
      }

      if (!navigator.onLine) {
        this.pendingPush = true;
        this.setStatus("offline", "Đang ngoại tuyến — sẽ tự đồng bộ ngay khi có mạng.");
        showToast("Đang ngoại tuyến, sẽ tự đồng bộ khi có mạng.");
        return true;
      }

      this.subscribe();
      showToast(`Đã kết nối phòng đồng bộ "${cleanId}"!`);
      return true;
    },

    disconnect() {
      if (this.unsubscribe) {
        this.unsubscribe();
        this.unsubscribe = null;
      }
      clearTimeout(this.pushDebounceTimer);
      this.syncId = "";
      this.pendingPush = false;
      Storage.saveSyncId("");
      this.syncModalUI();
      this.setStatus("offline", "Đã ngắt kết nối Cloud — chuyển về chế độ lưu cục bộ.");
      showToast("Đã ngắt kết nối đồng bộ đám mây.");
    },

    subscribe() {
      if (!this.db || !this.syncId) return;
      if (this.unsubscribe) {
        this.unsubscribe();
        this.unsubscribe = null;
      }

      this.setStatus("syncing");
      const docRef = this.db.collection("dailyflow_rooms").doc(this.syncId);

      this.unsubscribe = docRef.onSnapshot(
        (snapshot) => {
          if (!snapshot.exists) {
            // Phòng mới chưa có dữ liệu trên Cloud -> đẩy dữ liệu cục bộ lên
            this.pushNow();
            return;
          }

          const payload = snapshot.data();
          if (!payload || !payload.data) {
            this.setStatus("synced");
            return;
          }

          // Bỏ qua bản ghi do chính thiết bị này vừa đẩy lên
          if (payload.updatedBy === this.clientId) {
            this.setStatus("synced");
            return;
          }

          const remoteTs = Number(payload.updatedAt) || 0;
          const localTs = Number(state.updatedAt) || 0;

          if (remoteTs > localTs) {
            state = sanitizeImportedState(payload.data);
            state.updatedAt = remoteTs;
            StateManager.rolloverIfNewDay();
            Storage.saveState(state);
            PomodoroTimer.syncFromState();
            Renderer.renderAll();
            this.setStatus("synced");
          } else if (localTs > remoteTs && this.pendingPush) {
            this.pushNow();
          } else {
            this.setStatus("synced");
          }
        },
        () => {
          this.setStatus(
            "offline",
            "Không thể kết nối Firestore (kiểm tra mạng hoặc Firestore Rules)."
          );
        }
      );
    },

    schedulePush() {
      if (!this.syncId || !this.db) return;
      if (!navigator.onLine) {
        this.pendingPush = true;
        this.setStatus("offline", "Đang ngoại tuyến — đã lưu cục bộ, chờ có mạng để đồng bộ.");
        return;
      }

      this.setStatus("syncing");
      clearTimeout(this.pushDebounceTimer);
      this.pushDebounceTimer = setTimeout(() => this.pushNow(), 320);
    },

    pushNow() {
      if (!this.syncId || !this.db) return;
      if (!navigator.onLine) {
        this.pendingPush = true;
        this.setStatus("offline");
        return;
      }

      this.setStatus("syncing");
      const docRef = this.db.collection("dailyflow_rooms").doc(this.syncId);
      docRef
        .set(
          {
            data: state,
            updatedAt: state.updatedAt || Date.now(),
            updatedBy: this.clientId
          },
          { merge: true }
        )
        .then(() => {
          this.pendingPush = false;
          this.setStatus("synced");
        })
        .catch(() => {
          this.pendingPush = true;
          this.setStatus("offline", "Lỗi ghi Firestore — đã lưu an toàn vào máy.");
        });
    }
  };

  /* ==========================================================================
     7. NOTIFICATIONS MODULE (Web Notification API + Nhắc lịch theo giờ)
     ========================================================================== */
  const Notifications = {
    enabled: Storage.loadNotifyPref(),
    notifiedKeys: new Set(),

    isSupported() {
      return typeof window !== "undefined" && "Notification" in window;
    },

    init() {
      if (this.enabled && this.isSupported() && Notification.permission !== "granted") {
        this.enabled = false;
        Storage.saveNotifyPref(false);
      }
      this.renderButton();

      // Kiểm tra nhắc lịch công việc theo khung giờ mỗi 30 giây
      setInterval(() => this.checkScheduledReminders(), 30000);
    },

    async toggle() {
      if (!this.isSupported()) {
        showToast("Trình duyệt này chưa hỗ trợ Thông báo đẩy; âm thanh chuông & toast vẫn hoạt động.");
        return;
      }

      if (this.enabled) {
        this.enabled = false;
        Storage.saveNotifyPref(false);
        this.renderButton();
        showToast("Đã tắt thông báo trình duyệt.");
        return;
      }

      let perm = Notification.permission;
      if (perm === "default") {
        try {
          perm = await Notification.requestPermission();
        } catch {
          perm = "denied";
        }
      }

      if (perm === "granted") {
        this.enabled = true;
        Storage.saveNotifyPref(true);
        this.renderButton();
        showToast("🔔 Đã bật thông báo Pomodoro & nhắc lịch theo khung giờ!");
        this.send("DailyFlow — Thông báo đã bật", "Bạn sẽ nhận thông báo khi hết giờ Pomodoro và đến khung giờ học/tập.");
      } else {
        showToast("Quyền thông báo đang bị chặn trong cài đặt trình duyệt.");
      }
    },

    renderButton() {
      const btn = document.getElementById("notify-toggle-btn");
      const label = document.getElementById("notify-label");
      if (!btn) return;
      btn.classList.toggle("is-enabled", this.enabled);
      if (label) label.textContent = this.enabled ? "Thông báo: Bật" : "Thông báo";
    },

    send(title, body) {
      if (!this.enabled || !this.isSupported() || Notification.permission !== "granted") return;
      try {
        if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          navigator.serviceWorker.ready
            .then((reg) => reg.showNotification(title, { body, icon: "./icon.svg", badge: "./icon.svg" }))
            .catch(() => new Notification(title, { body, icon: "./icon.svg" }));
        } else {
          new Notification(title, { body, icon: "./icon.svg" });
        }
      } catch {
        // Fallback yên lặng nếu hệ điều hành chặn
      }
    },

    checkScheduledReminders() {
      const now = new Date();
      if (now.getMinutes() > 5) return; // Chỉ nhắc trong 5 phút đầu của khung giờ
      const todayKey = getDateKey(now);
      const currentHour = `${String(now.getHours()).padStart(2, "0")}:00`;

      state.todos.forEach((task) => {
        if (task.done || task.scheduledDate !== todayKey || task.timeBlock !== currentHour) return;
        const alertKey = `${todayKey}_${currentHour}_${task.id}`;
        if (this.notifiedKeys.has(alertKey)) return;

        this.notifiedKeys.add(alertKey);
        AudioBell.play();
        showToast(`⏰ Đến giờ (${currentHour}): ${task.text}`);
        this.send(`⏰ Đến khung giờ ${currentHour}`, task.text);
      });
    }
  };

  /* ==========================================================================
     8. TOUCH-FRIENDLY QUICK SCHEDULE SHEET (Thay thế Kéo thả trên Mobile)
     ========================================================================== */
  const TouchScheduleSheet = {
    activeTaskId: null,
    draftDate: "",
    draftHour: "",

    open(taskId) {
      const task = state.todos.find((t) => t.id === taskId);
      if (!task) return;

      this.activeTaskId = taskId;
      this.draftDate = task.scheduledDate || "";
      this.draftHour = task.timeBlock || "";

      const preview = document.getElementById("sheet-task-preview");
      const hourSelect = document.getElementById("sheet-hour-select");
      preview.textContent = task.text;
      hourSelect.value = this.draftHour;

      this.renderDayButtons();
      document.getElementById("schedule-sheet").hidden = false;
    },

    close() {
      this.activeTaskId = null;
      document.getElementById("schedule-sheet").hidden = true;
    },

    renderDayButtons() {
      const grid = document.getElementById("sheet-days-grid");
      grid.innerHTML = "";
      const weekDates = getWeekDates(state.weekOffset);

      weekDates.forEach((day) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `sheet-day-btn${this.draftDate === day.key ? " active" : ""}`;

        const title = document.createElement("strong");
        title.textContent = day.isGym ? `${day.shortName} 🏋️` : day.shortName;

        const sub = document.createElement("span");
        sub.textContent = day.isToday ? "Hôm nay" : day.ddmm;

        btn.append(title, sub);
        btn.addEventListener("click", () => {
          this.draftDate = day.key;
          this.renderDayButtons();
        });
        grid.appendChild(btn);
      });

      const noneBtn = document.createElement("button");
      noneBtn.type = "button";
      noneBtn.className = `sheet-day-btn${this.draftDate === "" ? " active" : ""}`;
      const noneTitle = document.createElement("strong");
      noneTitle.textContent = "Bỏ lịch";
      const noneSub = document.createElement("span");
      noneSub.textContent = "Chưa xếp";
      noneBtn.append(noneTitle, noneSub);
      noneBtn.addEventListener("click", () => {
        this.draftDate = "";
        this.draftHour = "";
        document.getElementById("sheet-hour-select").value = "";
        this.renderDayButtons();
      });
      grid.appendChild(noneBtn);
    },

    save() {
      const task = state.todos.find((t) => t.id === this.activeTaskId);
      if (!task) return this.close();

      const chosenHour = document.getElementById("sheet-hour-select").value;
      task.timeBlock = chosenHour;
      // Nếu chọn khung giờ nhưng chưa chọn ngày -> tự gán vào ngày đang chọn hoặc hôm nay
      task.scheduledDate =
        this.draftDate || (chosenHour ? state.selectedDate || getDateKey() : "");

      StateManager.commit();
      this.close();
      showToast("Đã cập nhật lịch cho tác vụ.");
    }
  };

  /* ==========================================================================
     9. HTML5 DRAG & DROP CONTROLLER MODULE (Desktop)
     ========================================================================== */
  const DragDrop = {
    draggedId: null,
    sourceContext: null,

    clearVisuals() {
      document
        .querySelectorAll(".is-dragging, .drag-over, .drag-insert-before, .drag-insert-after")
        .forEach((el) => {
          el.classList.remove(
            "is-dragging",
            "drag-over",
            "drag-insert-before",
            "drag-insert-after"
          );
        });
    },

    attachDraggable(el, taskId, sourceContext) {
      el.setAttribute("draggable", "true");
      el.dataset.taskId = taskId;

      el.addEventListener("dragstart", (e) => {
        if (e.target.closest("input, button, select")) {
          e.preventDefault();
          return;
        }
        this.draggedId = taskId;
        this.sourceContext = sourceContext;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", taskId);
        requestAnimationFrame(() => el.classList.add("is-dragging"));
      });

      el.addEventListener("dragend", () => {
        this.draggedId = null;
        this.sourceContext = null;
        this.clearVisuals();
      });
    },

    attachReorderTarget(el, targetTaskId, onReorderDrop) {
      el.addEventListener("dragover", (e) => {
        if (!this.draggedId || this.draggedId === targetTaskId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";

        const rect = el.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        el.classList.toggle("drag-insert-before", !isAfter);
        el.classList.toggle("drag-insert-after", isAfter);
      });

      el.addEventListener("dragleave", () => {
        el.classList.remove("drag-insert-before", "drag-insert-after");
      });

      el.addEventListener("drop", (e) => {
        const draggedId = this.draggedId || e.dataTransfer.getData("text/plain");
        if (!draggedId || draggedId === targetTaskId) return;
        e.preventDefault();
        e.stopPropagation();

        const rect = el.getBoundingClientRect();
        const isAfter = e.clientY > rect.top + rect.height / 2;
        this.clearVisuals();
        onReorderDrop(draggedId, targetTaskId, isAfter);
      });
    },

    attachDropZone(zoneEl, onDropCallback) {
      zoneEl.addEventListener("dragover", (e) => {
        if (!this.draggedId) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        zoneEl.classList.add("drag-over");
      });

      zoneEl.addEventListener("dragleave", (e) => {
        if (!zoneEl.contains(e.relatedTarget)) {
          zoneEl.classList.remove("drag-over");
        }
      });

      zoneEl.addEventListener("drop", (e) => {
        const draggedId = this.draggedId || e.dataTransfer.getData("text/plain");
        if (!draggedId) return;
        e.preventDefault();
        this.clearVisuals();
        onDropCallback(draggedId);
      });
    }
  };

  /* ==========================================================================
     10. WEB AUDIO API BELL MODULE
     ========================================================================== */
  const AudioBell = {
    ctx: null,

    ensureContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) this.ctx = new AudioCtx();
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    play() {
      try {
        const ctx = this.ensureContext();
        if (!ctx) return;
        const now = ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5];

        notes.forEach((freq, idx) => {
          const start = now + idx * 0.13;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, start);

          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.exponentialRampToValueAtTime(0.16, start + 0.025);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.9);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 0.95);
        });
      } catch {
        // Ignore
      }
    }
  };

  /* ==========================================================================
     11. CONFETTI MODULE
     ========================================================================== */
  const Confetti = {
    burst() {
      const canvas = document.getElementById("confetti-canvas");
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      const palette = ["#818cf8", "#6366f1", "#34d399", "#fbbf24", "#f472b6", "#38bdf8"];
      const particles = Array.from({ length: 95 }, () => ({
        x: canvas.width * (0.2 + Math.random() * 0.6),
        y: canvas.height * 0.3,
        vx: (Math.random() - 0.5) * 13,
        vy: Math.random() * -12 - 3,
        size: Math.random() * 7 + 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.2,
        color: palette[Math.floor(Math.random() * palette.length)],
        life: 1
      }));

      function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let active = false;

        particles.forEach((p) => {
          if (p.life <= 0) return;
          active = true;
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.3;
          p.rot += p.vRot;
          p.life -= 0.014;

          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.6);
          ctx.restore();
        });

        if (active) {
          requestAnimationFrame(animate);
        } else {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }

      requestAnimationFrame(animate);
    }
  };

  /* ==========================================================================
     12. POMODORO TIMER MODULE
     ========================================================================== */
  let timerInterval = null;

  const PomodoroTimer = {
    init() {
      this.syncFromState();
      this.render();
    },

    syncFromState() {
      clearInterval(timerInterval);
      timerInterval = null;
      if (state.timer.isRunning && state.timer.endTime) {
        const left = Math.ceil((state.timer.endTime - Date.now()) / 1000);
        if (left > 0) {
          state.timer.remainingSec = left;
          this.startTicking();
        } else {
          this.complete(false);
        }
      } else {
        document.title = DEFAULT_TITLE;
      }
    },

    setMode(mode, minutes) {
      this.pause(true);
      state.timer.mode = mode;
      state.timer.durationSec = minutes * 60;
      state.timer.remainingSec = minutes * 60;
      state.timer.endTime = null;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      CloudSync.schedulePush();
      this.render();
    },

    toggle() {
      AudioBell.ensureContext();
      if (state.timer.isRunning) {
        this.pause();
      } else {
        this.start();
      }
    },

    start() {
      if (state.timer.remainingSec <= 0) {
        state.timer.remainingSec = state.timer.durationSec;
      }
      state.timer.isRunning = true;
      state.timer.endTime = Date.now() + state.timer.remainingSec * 1000;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      CloudSync.schedulePush();
      this.startTicking();
      this.render();
    },

    pause(silent = false) {
      if (state.timer.isRunning && state.timer.endTime) {
        state.timer.remainingSec = Math.max(
          0,
          Math.ceil((state.timer.endTime - Date.now()) / 1000)
        );
      }
      state.timer.isRunning = false;
      state.timer.endTime = null;
      clearInterval(timerInterval);
      timerInterval = null;
      document.title = DEFAULT_TITLE;
      if (!silent) {
        state.updatedAt = Date.now();
        Storage.saveState(state);
        CloudSync.schedulePush();
      }
      this.render();
    },

    reset() {
      this.pause(true);
      state.timer.remainingSec = state.timer.durationSec;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      CloudSync.schedulePush();
      this.render();
    },

    startTicking() {
      clearInterval(timerInterval);
      timerInterval = setInterval(() => {
        if (!state.timer.isRunning || !state.timer.endTime) return;
        const left = Math.ceil((state.timer.endTime - Date.now()) / 1000);
        if (left <= 0) {
          this.complete(true);
        } else {
          state.timer.remainingSec = left;
          this.render();
        }
      }, 250);
    },

    complete(playSound = true) {
      clearInterval(timerInterval);
      timerInterval = null;
      state.timer.isRunning = false;
      state.timer.endTime = null;
      state.timer.remainingSec = 0;

      const modeInfo = POMO_MODES[state.timer.mode];
      if (modeInfo && modeInfo.isFocus) {
        state.timer.sessionsToday = (state.timer.sessionsToday || 0) + 1;
      }

      document.title = DEFAULT_TITLE;
      state.updatedAt = Date.now();
      Storage.saveState(state);
      CloudSync.schedulePush();
      this.render();

      if (playSound) {
        AudioBell.play();
        Notifications.send(
          `🔔 Hết giờ ${modeInfo ? modeInfo.label : "Pomodoro"}!`,
          modeInfo && modeInfo.isFocus
            ? "Bạn đã hoàn thành 1 phiên tập trung. Nghỉ ngắn một chút nhé!"
            : "Hết giờ nghỉ rồi — sẵn sàng quay lại tập trung thôi!"
        );
      }
      showToast(`🔔 Hoàn thành phiên ${modeInfo ? modeInfo.label : "Pomodoro"}!`);
    },

    toggleFullscreen(forceState) {
      const card = document.getElementById("card-pomodoro");
      const btn = document.getElementById("timer-fullscreen-btn");
      if (!card || !btn) return;

      const shouldOpen =
        typeof forceState === "boolean"
          ? forceState
          : !card.classList.contains("is-fullscreen");

      card.classList.toggle("is-fullscreen", shouldOpen);
      document.body.classList.toggle("pomodoro-focus-mode", shouldOpen);
      btn.setAttribute(
        "aria-label",
        shouldOpen ? "Thoát chế độ toàn màn hình" : "Mở chế độ tập trung toàn màn hình"
      );
      btn.title = shouldOpen ? "Thu nhỏ (Esc)" : "Toàn màn hình tập trung";

      if (shouldOpen) {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(() => {});
        }
      } else if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
    },

    render() {
      const display = document.getElementById("timer-display");
      const subtext = document.getElementById("timer-subtext");
      const btn = document.getElementById("timer-start-pause");
      const modeBadge = document.getElementById("timer-mode-badge");
      const sessionsBadge = document.getElementById("pomo-sessions-badge");
      const ring = document.getElementById("timer-ring-progress");

      const mins = Math.floor(state.timer.remainingSec / 60);
      const secs = state.timer.remainingSec % 60;
      const formatted = `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;

      display.textContent = formatted;
      btn.textContent = state.timer.isRunning ? "Tạm dừng" : "Bắt đầu";

      const modeInfo = POMO_MODES[state.timer.mode] || POMO_MODES.focus25;
      modeBadge.textContent = modeInfo.label;
      sessionsBadge.textContent = `${state.timer.sessionsToday || 0} phiên`;

      if (state.timer.isRunning) {
        subtext.textContent = "Đang tập trung...";
        document.title = `${formatted} • DailyFlow`;
      } else if (state.timer.remainingSec === 0) {
        subtext.textContent = "Hoàn thành!";
      } else if (state.timer.remainingSec < state.timer.durationSec) {
        subtext.textContent = "Đang tạm dừng";
      } else {
        subtext.textContent = "Sẵn sàng";
      }

      const ratio =
        state.timer.durationSec > 0
          ? state.timer.remainingSec / state.timer.durationSec
          : 0;
      ring.style.strokeDasharray = String(RING_CIRCUMFERENCE);
      ring.style.strokeDashoffset = String(RING_CIRCUMFERENCE * (1 - ratio));

      document.querySelectorAll(".mode-btn").forEach((el) => {
        el.classList.toggle("active", el.dataset.mode === state.timer.mode);
      });
    }
  };

  /* ==========================================================================
     13. UI RENDERER MODULE
     ========================================================================== */
  const Renderer = {
    renderAll() {
      this.renderHeader();
      this.renderProgress();
      this.renderMITs();
      this.renderHabits();
      this.renderHeatmap();
      this.renderTodos();
      this.renderPlanner();
      PomodoroTimer.render();
    },

    renderHeader() {
      const now = new Date();
      document.getElementById("current-date-label").textContent = formatDisplayDate(now);
      document.getElementById("streak-count").textContent = String(state.streak);

      const chip = document.getElementById("day-mode-chip");
      const badge = DaySchedule.getDayModeBadge(now);
      chip.textContent = badge.text;
      chip.classList.toggle("gym-day", badge.isGym);
    },

    renderProgress() {
      const { total, done, pct } = StateManager.getNonNegotiablesStats();
      document.getElementById("daily-progress-percent").textContent = `${pct}%`;
      document.getElementById("progress-detail-text").textContent = `${done}/${total} mục hoàn thành`;
      document.getElementById("daily-progress-fill").style.width = `${pct}%`;
      document.getElementById("daily-progress-track").setAttribute("aria-valuenow", String(pct));

      const status = document.getElementById("progress-status-text");
      if (total > 0 && pct === 100) {
        status.textContent = "Hoàn hảo! Bạn đã hoàn thành 100% kỷ luật hôm nay";
      } else if (pct >= 60) {
        status.textContent = "Nhịp độ rất tốt — cố thêm chút nữa để về đích!";
      } else if (pct > 0) {
        status.textContent = "Khởi đầu thuận lợi — duy trì sự tập trung nhé";
      } else {
        status.textContent = "Giữ nhịp kỷ luật — học sâu & tập đều";
      }
    },

    renderMITs() {
      const list = document.getElementById("mit-list");
      const counter = document.getElementById("mit-counter");
      counter.textContent = `${state.mits.length}/3 MITs`;
      list.innerHTML = "";

      if (state.mits.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent = "Chưa có MIT nào. Hãy đặt tối đa 3 mục tiêu quan trọng nhất.";
        list.appendChild(empty);
        return;
      }

      state.mits.forEach((mit) => {
        const row = this.createCheckRow({
          text: mit.text,
          done: mit.done,
          onToggle: () => {
            mit.done = !mit.done;
            StateManager.evaluateDailyDiscipline();
            StateManager.commit();
          },
          onDelete: () => {
            state.mits = state.mits.filter((m) => m.id !== mit.id);
            StateManager.evaluateDailyDiscipline();
            StateManager.commit();
          }
        });

        const meta = row.querySelector(".item-meta");
        const cat = CATEGORY_META[mit.category] || CATEGORY_META.study;
        const prio = PRIORITY_META[mit.priority] || PRIORITY_META.high;

        const prioEl = document.createElement("span");
        prioEl.className = `prio-badge ${prio.className}`;
        prioEl.textContent = prio.label;

        const catEl = document.createElement("span");
        catEl.className = `tag-badge ${cat.className}`;
        catEl.textContent = cat.label;

        meta.prepend(prioEl);
        meta.prepend(catEl);
        list.appendChild(row);
      });
    },

    renderHabits() {
      const list = document.getElementById("habit-list");
      const counter = document.getElementById("habit-counter");
      const stats = StateManager.getHabitsStats();
      counter.textContent = `${stats.done}/${stats.total}`;
      list.innerHTML = "";

      if (state.habits.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent = "Chưa có thói quen nào.";
        list.appendChild(empty);
        return;
      }

      state.habits.forEach((habit) => {
        const row = this.createCheckRow({
          text: habit.text,
          done: habit.done,
          subtag: habit.isSmart ? "Tự động theo thứ trong tuần" : null,
          extraClass: habit.isSmart ? "smart-habit" : "",
          onToggle: () => {
            habit.done = !habit.done;
            StateManager.evaluateDailyDiscipline();
            StateManager.commit();
          },
          onDelete: () => {
            state.habits = state.habits.filter((h) => h.id !== habit.id);
            StateManager.evaluateDailyDiscipline();
            StateManager.commit();
          }
        });

        list.appendChild(row);
      });
    },

    renderHeatmap() {
      const grid = document.getElementById("heatmap-grid");
      grid.innerHTML = "";
      const today = new Date();
      const todayStats = StateManager.getNonNegotiablesStats();

      for (let offset = 6; offset >= 0; offset--) {
        const d = new Date(today);
        d.setDate(today.getDate() - offset);
        const key = getDateKey(d);
        const pct = offset === 0 ? todayStats.pct : state.history[key] ?? 0;

        let level = 0;
        if (pct > 0 && pct < 35) level = 1;
        else if (pct >= 35 && pct < 70) level = 2;
        else if (pct >= 70 && pct < 100) level = 3;
        else if (pct === 100) level = 4;

        const cell = document.createElement("div");
        cell.className = "heat-cell";

        const box = document.createElement("div");
        box.className = `heat-box${offset === 0 ? " is-today" : ""}`;
        box.dataset.level = String(level);
        box.title = `${formatDisplayDate(d)} — Hoàn thành ${pct}%`;
        box.textContent = `${pct}%`;

        const dayLabel = document.createElement("span");
        dayLabel.className = "heat-day";
        dayLabel.textContent =
          offset === 0
            ? "Nay"
            : d.toLocaleDateString("vi-VN", { weekday: "short" });

        cell.append(box, dayLabel);
        grid.appendChild(cell);
      }
    },

    renderTodos() {
      const list = document.getElementById("todo-list");
      const counter = document.getElementById("todo-counter");
      const filtered =
        activeTodoFilter === "all"
          ? state.todos
          : state.todos.filter((t) => t.category === activeTodoFilter);

      counter.textContent = `${state.todos.length} việc`;
      list.innerHTML = "";

      if (filtered.length === 0) {
        const empty = document.createElement("li");
        empty.className = "empty-state";
        empty.textContent =
          activeTodoFilter === "all"
            ? "Danh sách việc cần làm đang trống."
            : "Không có việc nào trong phân loại này.";
        list.appendChild(empty);
        return;
      }

      filtered.forEach((todo) => {
        const row = this.createCheckRow({
          text: todo.text,
          done: todo.done,
          draggable: true,
          onQuickMove: () => TouchScheduleSheet.open(todo.id),
          onToggle: () => {
            todo.done = !todo.done;
            StateManager.commit();
          },
          onDelete: () => {
            state.todos = state.todos.filter((t) => t.id !== todo.id);
            StateManager.commit();
          }
        });

        const meta = row.querySelector(".item-meta");
        const cat = CATEGORY_META[todo.category] || CATEGORY_META.study;
        const prio = PRIORITY_META[todo.priority] || PRIORITY_META.medium;

        const scheduleLabel = formatShortScheduleBadge(todo.scheduledDate, todo.timeBlock);
        if (scheduleLabel) {
          const chip = document.createElement("span");
          chip.className = "time-chip";
          chip.textContent = scheduleLabel;
          meta.prepend(chip);
        }

        const prioEl = document.createElement("span");
        prioEl.className = `prio-badge ${prio.className}`;
        prioEl.textContent = prio.label;
        meta.prepend(prioEl);

        const catEl = document.createElement("span");
        catEl.className = `tag-badge ${cat.className}`;
        catEl.textContent = cat.label;
        meta.prepend(catEl);

        DragDrop.attachDraggable(row, todo.id, "todo");
        DragDrop.attachReorderTarget(row, todo.id, (draggedId, targetId, isAfter) => {
          if (StateManager.reorderTask(draggedId, targetId, isAfter)) {
            showToast("Đã cập nhật thứ tự ưu tiên.");
            StateManager.commit();
          }
        });

        list.appendChild(row);
      });
    },

    renderPlanner() {
      const weekDates = getWeekDates(state.weekOffset);
      const rangeLabel = document.getElementById("planner-range-label");
      const first = weekDates[0];
      const last = weekDates[6];
      rangeLabel.textContent = `${first.ddmm} – ${last.ddmm}/${last.date.getFullYear()}`;

      if (!weekDates.some((d) => d.key === state.selectedDate)) {
        const todayInWeek = weekDates.find((d) => d.isToday);
        state.selectedDate = todayInWeek ? todayInWeek.key : weekDates[0].key;
      }

      const isWeekView = state.plannerView === "week";
      document.getElementById("weekly-view").hidden = !isWeekView;
      document.getElementById("daily-view").hidden = isWeekView;

      const tabWeek = document.getElementById("view-tab-week");
      const tabDay = document.getElementById("view-tab-day");
      tabWeek.classList.toggle("active", isWeekView);
      tabWeek.setAttribute("aria-selected", String(isWeekView));
      tabDay.classList.toggle("active", !isWeekView);
      tabDay.setAttribute("aria-selected", String(!isWeekView));

      if (isWeekView) {
        this.renderWeeklyGrid(weekDates);
      } else {
        this.renderDailyView(weekDates);
      }
    },

    renderWeeklyGrid(weekDates) {
      const grid = document.getElementById("week-grid");
      grid.innerHTML = "";

      weekDates.forEach((day) => {
        const col = document.createElement("div");
        col.className = `week-col${day.isToday ? " is-today" : ""}`;
        col.dataset.dropDate = day.key;

        const head = document.createElement("div");
        head.className = "week-col-head";

        const dateBtn = document.createElement("button");
        dateBtn.type = "button";
        dateBtn.className = "week-col-date-btn";
        dateBtn.title = "Nhấn để xem Timeline chi tiết 06:00–23:00 của ngày này";

        const nameEl = document.createElement("span");
        nameEl.className = "week-day-name";
        nameEl.textContent = day.name;

        const numEl = document.createElement("span");
        numEl.className = "week-day-num";
        numEl.textContent = day.ddmm;

        dateBtn.append(nameEl, numEl);
        dateBtn.addEventListener("click", () => {
          state.selectedDate = day.key;
          state.plannerView = "day";
          StateManager.commit();
        });

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "week-add-btn";
        addBtn.title = `Thêm nhanh việc vào ${day.name} (${day.ddmm})`;
        addBtn.setAttribute("aria-label", `Thêm việc vào ${day.name}`);
        addBtn.textContent = openQuickAddDate === day.key ? "−" : "+";
        addBtn.addEventListener("click", () => {
          openQuickAddDate = openQuickAddDate === day.key ? null : day.key;
          this.renderWeeklyGrid(weekDates);
          if (openQuickAddDate === day.key) {
            const input = grid.querySelector(`.week-quick-form[data-date="${day.key}"] input`);
            if (input) input.focus();
          }
        });

        head.append(dateBtn, addBtn);
        col.appendChild(head);

        if (day.isToday || day.isGym) {
          const badges = document.createElement("div");
          badges.className = "week-col-badges";
          if (day.isToday) {
            const todayPill = document.createElement("span");
            todayPill.className = "week-today-pill";
            todayPill.textContent = "Hôm nay";
            badges.appendChild(todayPill);
          }
          if (day.isGym) {
            const gymPill = document.createElement("span");
            gymPill.className = "week-gym-pill";
            gymPill.textContent = "🏋️ Gym";
            badges.appendChild(gymPill);
          }
          col.appendChild(badges);
        }

        if (openQuickAddDate === day.key) {
          col.appendChild(this.createWeekQuickForm(day.key));
        }

        const listEl = document.createElement("div");
        listEl.className = "week-task-list";

        const dayTasks = state.todos.filter((t) => t.scheduledDate === day.key);

        if (dayTasks.length === 0) {
          const emptyDrop = document.createElement("div");
          emptyDrop.className = "week-empty-drop";
          emptyDrop.textContent = "Kéo việc vào đây hoặc bấm +";
          listEl.appendChild(emptyDrop);
        } else {
          dayTasks.forEach((task) => {
            const card = document.createElement("div");
            card.className = `week-task-card${task.done ? " completed" : ""}`;

            const top = document.createElement("div");
            top.className = "week-task-top";

            const handle = document.createElement("span");
            handle.className = "drag-handle";
            handle.title = "Kéo để dời ngày hoặc đổi thứ tự";
            handle.textContent = "⋮⋮";

            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.className = "item-checkbox";
            cb.checked = task.done;
            cb.setAttribute("aria-label", `Hoàn thành ${task.text}`);
            cb.addEventListener("change", () => {
              task.done = !task.done;
              StateManager.commit();
            });

            const title = document.createElement("span");
            title.className = "week-task-title";
            title.textContent = task.text;

            top.append(handle, cb, title);

            const bottom = document.createElement("div");
            bottom.className = "week-task-bottom";

            const tags = document.createElement("div");
            tags.className = "week-task-tags";

            const cat = CATEGORY_META[task.category] || CATEGORY_META.study;
            const catEl = document.createElement("span");
            catEl.className = `tag-badge ${cat.className}`;
            catEl.textContent = cat.label;
            tags.appendChild(catEl);

            if (task.timeBlock) {
              const timeEl = document.createElement("span");
              timeEl.className = "time-chip";
              timeEl.textContent = task.timeBlock;
              tags.appendChild(timeEl);
            }

            const cardActions = document.createElement("div");
            cardActions.className = "item-meta";

            const moveBtn = document.createElement("button");
            moveBtn.type = "button";
            moveBtn.className = "quick-move-btn";
            moveBtn.title = "Chuyển ngày / khung giờ nhanh";
            moveBtn.setAttribute("aria-label", "Chuyển ngày hoặc khung giờ");
            moveBtn.textContent = "📅";
            moveBtn.addEventListener("click", () => TouchScheduleSheet.open(task.id));

            const unscheduleBtn = document.createElement("button");
            unscheduleBtn.type = "button";
            unscheduleBtn.className = "delete-btn";
            unscheduleBtn.title = "Gỡ khỏi lịch tuần";
            unscheduleBtn.setAttribute("aria-label", "Gỡ khỏi lịch tuần");
            unscheduleBtn.textContent = "✕";
            unscheduleBtn.addEventListener("click", () => {
              task.scheduledDate = "";
              task.timeBlock = "";
              StateManager.commit();
            });

            cardActions.append(moveBtn, unscheduleBtn);
            bottom.append(tags, cardActions);
            card.append(top, bottom);

            DragDrop.attachDraggable(card, task.id, "week");
            DragDrop.attachReorderTarget(card, task.id, (draggedId, targetId, isAfter) => {
              StateManager.moveTaskToDate(draggedId, day.key, targetId, isAfter);
            });

            listEl.appendChild(card);
          });
        }

        col.appendChild(listEl);

        DragDrop.attachDropZone(col, (draggedId) => {
          StateManager.moveTaskToDate(draggedId, day.key);
        });

        grid.appendChild(col);
      });
    },

    createWeekQuickForm(dateKey) {
      const form = document.createElement("form");
      form.className = "week-quick-form";
      form.dataset.date = dateKey;

      const input = document.createElement("input");
      input.type = "text";
      input.placeholder = "Tên việc cần làm...";
      input.maxLength = 100;

      const row = document.createElement("div");
      row.className = "week-quick-row";

      const catSelect = document.createElement("select");
      [
        ["study", "Học tập"],
        ["exam", "IELTS/VACT"],
        ["workout", "Tập luyện"],
        ["personal", "Cá nhân"]
      ].forEach(([val, lbl]) => {
        const opt = document.createElement("option");
        opt.value = val;
        opt.textContent = lbl;
        catSelect.appendChild(opt);
      });

      const timeSelect = document.createElement("select");
      const emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = "Cả ngày";
      timeSelect.appendChild(emptyOpt);
      HOURS.forEach((h) => {
        const opt = document.createElement("option");
        opt.value = h;
        opt.textContent = h;
        timeSelect.appendChild(opt);
      });

      row.append(catSelect, timeSelect);

      const actions = document.createElement("div");
      actions.className = "week-quick-actions";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "btn btn-ghost";
      cancelBtn.textContent = "Hủy";
      cancelBtn.addEventListener("click", () => {
        openQuickAddDate = null;
        this.renderPlanner();
      });

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "btn btn-primary";
      saveBtn.textContent = "Lưu";

      actions.append(cancelBtn, saveBtn);
      form.append(input, row, actions);

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = input.value.trim();
        if (!text) return showToast("Vui lòng nhập tên công việc.");

        state.todos.push({
          id: uid(),
          text,
          category: catSelect.value,
          priority: "medium",
          scheduledDate: dateKey,
          timeBlock: timeSelect.value,
          done: false
        });
        openQuickAddDate = null;
        StateManager.commit();
        showToast("Đã thêm việc vào lịch tuần.");
      });

      form.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          openQuickAddDate = null;
          this.renderPlanner();
        }
      });

      return form;
    },

    renderDailyView(weekDates) {
      const picker = document.getElementById("day-picker-bar");
      picker.innerHTML = "";

      weekDates.forEach((day) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `day-pill-btn${day.key === state.selectedDate ? " active" : ""}`;

        const nameEl = document.createElement("span");
        nameEl.className = "day-pill-name";
        nameEl.textContent = day.isToday ? `${day.shortName} (Nay)` : day.name;

        const dateEl = document.createElement("span");
        dateEl.className = "day-pill-date";
        dateEl.textContent = day.ddmm;

        btn.append(nameEl, dateEl);

        if (day.isGym) {
          const gymEl = document.createElement("span");
          gymEl.className = "day-pill-gym";
          gymEl.textContent = "🏋️ Gym";
          btn.appendChild(gymEl);
        }

        btn.addEventListener("click", () => {
          state.selectedDate = day.key;
          StateManager.commit();
        });

        picker.appendChild(btn);
      });

      // Tự cuộn thanh chọn ngày tới đúng ngày đang xem (đặc biệt tiện trên Mobile)
      requestAnimationFrame(() => {
        const activePill = picker.querySelector(".day-pill-btn.active");
        if (activePill) {
          const targetLeft =
            activePill.offsetLeft - (picker.clientWidth - activePill.offsetWidth) / 2;
          picker.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
        }
      });

      const oldZone = document.getElementById("daily-unscheduled-zone");
      const unscheduledZone = oldZone.cloneNode(false);
      oldZone.parentNode.replaceChild(unscheduledZone, oldZone);

      const head = document.createElement("div");
      head.className = "daily-unscheduled-head";
      head.innerHTML = `<span class="subsection-title">Việc trong ngày chưa gán khung giờ</span><span class="subsection-hint">Kéo hoặc chạm 📅 để gán khung giờ chi tiết</span>`;

      const unscheduledList = document.createElement("div");
      unscheduledList.className = "daily-unscheduled-list";
      unscheduledList.id = "daily-unscheduled-list";

      const dayTasksNoHour = state.todos.filter(
        (t) => t.scheduledDate === state.selectedDate && !t.timeBlock
      );

      if (dayTasksNoHour.length === 0) {
        const placeholder = document.createElement("span");
        placeholder.className = "timeline-placeholder";
        placeholder.textContent =
          "Không có việc nào chưa xếp giờ trong ngày này (có thể kéo việc từ Quick To-do vào khung giờ bên dưới).";
        unscheduledList.appendChild(placeholder);
      } else {
        dayTasksNoHour.forEach((task) => {
          const chip = document.createElement("div");
          chip.className = "unscheduled-chip-card";

          const handle = document.createElement("span");
          handle.className = "drag-handle";
          handle.textContent = "⋮⋮";

          const label = document.createElement("span");
          label.textContent = task.text;

          const cat = CATEGORY_META[task.category] || CATEGORY_META.study;
          const catEl = document.createElement("span");
          catEl.className = `tag-badge ${cat.className}`;
          catEl.textContent = cat.label;

          const moveBtn = document.createElement("button");
          moveBtn.type = "button";
          moveBtn.className = "quick-move-btn";
          moveBtn.title = "Chọn khung giờ";
          moveBtn.textContent = "📅";
          moveBtn.addEventListener("click", () => TouchScheduleSheet.open(task.id));

          chip.append(handle, label, catEl, moveBtn);
          DragDrop.attachDraggable(chip, task.id, "timeline");
          unscheduledList.appendChild(chip);
        });
      }

      unscheduledZone.append(head, unscheduledList);
      DragDrop.attachDropZone(unscheduledZone, (draggedId) => {
        StateManager.moveTaskToTimeSlot(draggedId, state.selectedDate, "");
      });

      const container = document.getElementById("timeline-list");
      container.innerHTML = "";

      const isSelectedToday = state.selectedDate === getDateKey();
      const currentHourStr = `${String(new Date().getHours()).padStart(2, "0")}:00`;

      HOURS.forEach((hour) => {
        const tasks = state.todos.filter(
          (t) => t.scheduledDate === state.selectedDate && t.timeBlock === hour
        );
        const isCurrent = isSelectedToday && hour === currentHourStr;

        const slot = document.createElement("div");
        slot.className = `timeline-slot${tasks.length ? " has-task" : " is-empty"}${
          isCurrent ? " is-current-hour" : ""
        }`;
        slot.dataset.dropHour = hour;

        const hourWrap = document.createElement("div");
        hourWrap.className = "timeline-hour-wrap";

        const hourEl = document.createElement("span");
        hourEl.className = "timeline-hour";
        hourEl.textContent = hour;
        hourWrap.appendChild(hourEl);

        if (isCurrent) {
          const nowTag = document.createElement("span");
          nowTag.className = "timeline-now-tag";
          nowTag.textContent = "Hiện tại";
          hourWrap.appendChild(nowTag);
        }

        const contentEl = document.createElement("div");
        contentEl.className = "timeline-content";

        if (tasks.length > 0) {
          tasks.forEach((task) => {
            const taskRow = document.createElement("div");
            taskRow.className = "timeline-task-item";

            const left = document.createElement("div");
            left.className = "timeline-task-left";

            const handle = document.createElement("span");
            handle.className = "drag-handle";
            handle.title = "Kéo sang khung giờ khác";
            handle.textContent = "⋮⋮";

            const cb = document.createElement("input");
            cb.type = "checkbox";
            cb.className = "item-checkbox";
            cb.checked = task.done;
            cb.setAttribute("aria-label", `Đánh dấu hoàn thành ${task.text}`);
            cb.addEventListener("change", () => {
              task.done = !task.done;
              StateManager.commit();
            });

            const text = document.createElement("span");
            text.className = `timeline-task-text${task.done ? " done" : ""}`;
            text.textContent = task.text;

            left.append(handle, cb, text);

            const right = document.createElement("div");
            right.className = "item-meta";

            const cat = CATEGORY_META[task.category] || CATEGORY_META.study;
            const catEl = document.createElement("span");
            catEl.className = `tag-badge ${cat.className}`;
            catEl.textContent = cat.label;

            const moveBtn = document.createElement("button");
            moveBtn.type = "button";
            moveBtn.className = "quick-move-btn";
            moveBtn.title = "Đổi ngày / khung giờ";
            moveBtn.textContent = "📅";
            moveBtn.addEventListener("click", () => TouchScheduleSheet.open(task.id));

            const unassignBtn = document.createElement("button");
            unassignBtn.type = "button";
            unassignBtn.className = "delete-btn";
            unassignBtn.title = "Gỡ khỏi khung giờ này";
            unassignBtn.setAttribute("aria-label", "Gỡ khỏi khung giờ");
            unassignBtn.textContent = "✕";
            unassignBtn.addEventListener("click", () => {
              task.timeBlock = "";
              StateManager.commit();
            });

            right.append(catEl, moveBtn, unassignBtn);
            taskRow.append(left, right);

            DragDrop.attachDraggable(taskRow, task.id, "timeline");
            contentEl.appendChild(taskRow);
          });
        } else {
          const empty = document.createElement("span");
          empty.className = "timeline-placeholder";
          empty.textContent = "Trống — thả việc vào đây hoặc nhấn để chọn giờ";
          contentEl.appendChild(empty);

          slot.addEventListener("click", () => {
            const timeSelect = document.getElementById("todo-timeblock");
            const todoInput = document.getElementById("todo-input");
            timeSelect.value = hour;
            if (window.innerWidth <= 768) {
              MobileNav.switchTab("todos");
            }
            todoInput.focus();
            showToast(
              `Đã chọn khung ${hour} cho ngày ${formatShortScheduleBadge(state.selectedDate, "")}.`
            );
          });
        }

        slot.append(hourWrap, contentEl);

        DragDrop.attachDropZone(slot, (draggedId) => {
          StateManager.moveTaskToTimeSlot(draggedId, state.selectedDate, hour);
        });

        container.appendChild(slot);
      });
    },

    createCheckRow({
      text,
      done,
      subtag = null,
      extraClass = "",
      draggable = false,
      onQuickMove = null,
      onToggle,
      onDelete
    }) {
      const li = document.createElement("li");
      li.className = `item-row${done ? " completed" : ""}${extraClass ? ` ${extraClass}` : ""}`;

      if (draggable) {
        const handle = document.createElement("span");
        handle.className = "drag-handle";
        handle.title = "Kéo thả để sắp xếp hoặc xếp vào lịch";
        handle.textContent = "⋮⋮";
        li.appendChild(handle);
      }

      const main = document.createElement("label");
      main.className = "item-main";

      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.className = "item-checkbox";
      checkbox.checked = done;
      checkbox.addEventListener("change", onToggle);

      const labelWrap = document.createElement("div");
      labelWrap.className = "item-label-wrap";

      const span = document.createElement("span");
      span.className = "item-label";
      span.textContent = text;
      labelWrap.appendChild(span);

      if (subtag) {
        const sub = document.createElement("span");
        sub.className = "item-subtag";
        sub.textContent = subtag;
        labelWrap.appendChild(sub);
      }

      main.append(checkbox, labelWrap);

      const meta = document.createElement("div");
      meta.className = "item-meta";

      if (onQuickMove) {
        const moveBtn = document.createElement("button");
        moveBtn.type = "button";
        moveBtn.className = "quick-move-btn";
        moveBtn.title = "Xếp lịch / Đổi thứ tự nhanh";
        moveBtn.setAttribute("aria-label", "Xếp lịch nhanh");
        moveBtn.textContent = "📅";
        moveBtn.addEventListener("click", onQuickMove);
        meta.appendChild(moveBtn);
      }

      const del = document.createElement("button");
      del.type = "button";
      del.className = "delete-btn";
      del.setAttribute("aria-label", "Xóa mục này");
      del.title = "Xóa";
      del.textContent = "✕";
      del.addEventListener("click", onDelete);

      meta.appendChild(del);
      li.append(main, meta);
      return li;
    }
  };

  /* ==========================================================================
     14. MOBILE BOTTOM NAVIGATION & PWA SERVICE WORKER
     ========================================================================== */
  const MobileNav = {
    switchTab(tab) {
      document.body.dataset.mobileTab = tab;
      document.querySelectorAll(".mobile-nav-btn").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.tab === tab);
      });
      window.scrollTo({ top: 0, behavior: "smooth" });

      if (tab === "week") {
        // Tự cuộn ngang tới cột Hôm nay trên Mobile Weekly Carousel
        setTimeout(() => {
          const grid = document.getElementById("week-grid");
          const todayCol = grid?.querySelector(".week-col.is-today");
          if (grid && todayCol) {
            const targetLeft =
              todayCol.offsetLeft - (grid.clientWidth - todayCol.offsetWidth) / 2;
            grid.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
          }
        }, 50);
      }
    }
  };

  function registerServiceWorker() {
    if (
      "serviceWorker" in navigator &&
      (window.location.protocol === "https:" || window.location.protocol === "http:")
    ) {
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (reloading) return;
        reloading = true;
        window.location.reload();
      });
      navigator.serviceWorker
        .register("./sw.js", { updateViaCache: "none" })
        .then((reg) => reg.update().catch(() => {}))
        .catch(() => {});
    }
  }

  /* ==========================================================================
     15. EVENT BINDINGS & INIT
     ========================================================================== */
  function populateTimeOptions() {
    const todoSelect = document.getElementById("todo-timeblock");
    const sheetSelect = document.getElementById("sheet-hour-select");
    HOURS.forEach((hour) => {
      const opt1 = document.createElement("option");
      opt1.value = hour;
      opt1.textContent = `Khung ${hour}`;
      todoSelect.appendChild(opt1);

      const opt2 = document.createElement("option");
      opt2.value = hour;
      opt2.textContent = `Khung ${hour}`;
      sheetSelect.appendChild(opt2);
    });
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", theme === "dark" ? "#0f172a" : "#f5f7fb");
    Storage.saveTheme(theme);
  }

  function bindEvents() {
    // Sáng / Tối
    document.getElementById("theme-toggle").addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      applyTheme(current === "dark" ? "light" : "dark");
    });

    // Mobile Bottom Navigation
    document.getElementById("mobile-bottom-nav").addEventListener("click", (e) => {
      const btn = e.target.closest(".mobile-nav-btn");
      if (!btn) return;
      MobileNav.switchTab(btn.dataset.tab || "today");
    });

    // Bật / Tắt Thông báo
    document.getElementById("notify-toggle-btn").addEventListener("click", () => {
      Notifications.toggle();
    });

    // Mở / Đóng Sync Modal & Touch Schedule Sheet
    document.getElementById("sync-btn").addEventListener("click", () => {
      CloudSync.syncModalUI();
      document.getElementById("sync-modal").hidden = false;
      document.getElementById("sync-id-input").focus();
    });

    document.querySelectorAll("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-close-modal");
        const modal = document.getElementById(id);
        if (modal) modal.hidden = true;
      });
    });

    document.querySelectorAll(".modal-backdrop").forEach((backdrop) => {
      backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) backdrop.hidden = true;
      });
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.getElementById("sync-modal").hidden = true;
        TouchScheduleSheet.close();
        PomodoroTimer.toggleFullscreen(false);
      }
    });

    // Đồng bộ trạng thái khi người dùng tự thoát fullscreen của trình duyệt (nút Esc / vuốt)
    document.addEventListener("fullscreenchange", () => {
      const card = document.getElementById("card-pomodoro");
      if (!document.fullscreenElement && card?.classList.contains("is-fullscreen")) {
        PomodoroTimer.toggleFullscreen(false);
      }
    });

    // Sync Modal actions
    document.getElementById("sync-generate-btn").addEventListener("click", () => {
      const id = CloudSync.generateRandomId();
      document.getElementById("sync-id-input").value = id;
      showToast(`Đã tạo mã ngẫu nhiên: ${id}`);
    });

    document.getElementById("sync-copy-btn").addEventListener("click", () => {
      const val = document.getElementById("sync-id-input").value.trim();
      if (!val) return showToast("Chưa có mã để sao chép.");
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard
          .writeText(val)
          .then(() => showToast("Đã sao chép Sync ID!"))
          .catch(() => showToast(`Sync ID của bạn: ${val}`));
      } else {
        showToast(`Sync ID của bạn: ${val}`);
      }
    });

    document.getElementById("sync-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const val = document.getElementById("sync-id-input").value;
      if (CloudSync.connect(val)) {
        document.getElementById("sync-modal").hidden = true;
      }
    });

    document.getElementById("sync-disconnect-btn").addEventListener("click", () => {
      CloudSync.disconnect();
    });

    // Touch Schedule Sheet actions
    document.getElementById("sheet-move-up").addEventListener("click", () => {
      if (StateManager.nudgeTaskOrder(TouchScheduleSheet.activeTaskId, -1)) {
        StateManager.commit();
        showToast("Đã đẩy tác vụ lên trên.");
      }
    });

    document.getElementById("sheet-move-down").addEventListener("click", () => {
      if (StateManager.nudgeTaskOrder(TouchScheduleSheet.activeTaskId, 1)) {
        StateManager.commit();
        showToast("Đã đưa tác vụ xuống dưới.");
      }
    });

    document.getElementById("sheet-unschedule-btn").addEventListener("click", () => {
      TouchScheduleSheet.draftDate = "";
      document.getElementById("sheet-hour-select").value = "";
      TouchScheduleSheet.save();
    });

    document.getElementById("sheet-save-btn").addEventListener("click", () => {
      TouchScheduleSheet.save();
    });

    // Thêm MIT
    document.getElementById("mit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("mit-input");
      const category = document.getElementById("mit-category").value;
      const priority = document.getElementById("mit-priority").value;
      const text = input.value.trim();

      if (!text) return showToast("Vui lòng nhập nội dung MIT.");
      if (state.mits.length >= 3) {
        return showToast("Bạn chỉ nên đặt tối đa 3 MITs mỗi ngày để tập trung sâu.");
      }

      state.mits.push({ id: uid(), text, category, priority, done: false });
      input.value = "";
      StateManager.evaluateDailyDiscipline();
      StateManager.commit();
    });

    // Thêm Daily Habit
    document.getElementById("habit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("habit-input");
      const text = input.value.trim();
      if (!text) return showToast("Vui lòng nhập tên thói quen.");

      state.habits.push({ id: uid(), text, done: false, isSmart: false });
      input.value = "";
      StateManager.evaluateDailyDiscipline();
      StateManager.commit();
    });

    // Thêm Quick To-do
    document.getElementById("todo-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("todo-input");
      const category = document.getElementById("todo-category").value;
      const priority = document.getElementById("todo-priority").value;
      const timeBlock = document.getElementById("todo-timeblock").value;
      const text = input.value.trim();

      if (!text) return showToast("Vui lòng nhập nội dung công việc.");

      const scheduledDate = timeBlock ? state.selectedDate || getDateKey() : "";

      state.todos.unshift({
        id: uid(),
        text,
        category,
        priority,
        scheduledDate,
        timeBlock,
        done: false
      });
      input.value = "";
      document.getElementById("todo-timeblock").value = "";
      StateManager.commit();
    });

    // Bộ lọc Quick To-do
    document.getElementById("todo-filter-bar").addEventListener("click", (e) => {
      const btn = e.target.closest(".filter-chip");
      if (!btn) return;
      activeTodoFilter = btn.dataset.filter || "all";
      document.querySelectorAll(".filter-chip").forEach((chip) => {
        chip.classList.toggle("active", chip === btn);
      });
      Renderer.renderTodos();
    });

    // Chuyển chế độ Xem theo Tuần / Chi tiết Ngày
    document.querySelectorAll(".view-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.plannerView = tab.dataset.view === "day" ? "day" : "week";
        openQuickAddDate = null;
        StateManager.commit();
      });
    });

    // Điều hướng Tuần
    document.getElementById("week-prev-btn").addEventListener("click", () => {
      state.weekOffset -= 1;
      openQuickAddDate = null;
      StateManager.commit();
    });

    document.getElementById("week-today-btn").addEventListener("click", () => {
      state.weekOffset = 0;
      state.selectedDate = getDateKey();
      openQuickAddDate = null;
      StateManager.commit();
    });

    document.getElementById("week-next-btn").addEventListener("click", () => {
      state.weekOffset += 1;
      openQuickAddDate = null;
      StateManager.commit();
    });

    // Pomodoro controls
    document.querySelectorAll(".mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mins = Number(btn.dataset.minutes);
        PomodoroTimer.setMode(btn.dataset.mode, mins);
        document.getElementById("custom-minutes").value = String(mins);
      });
    });

    document.getElementById("timer-start-pause").addEventListener("click", () => {
      PomodoroTimer.toggle();
    });

    document.getElementById("timer-reset").addEventListener("click", () => {
      PomodoroTimer.reset();
    });

    document.getElementById("timer-fullscreen-btn")?.addEventListener("click", () => {
      PomodoroTimer.toggleFullscreen();
    });

    document.getElementById("timer-test-bell").addEventListener("click", () => {
      AudioBell.play();
      showToast("🔔 Đang phát âm thanh chuông báo.");
    });

    document.getElementById("custom-timer-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = document.getElementById("custom-minutes");
      const mins = Number(input.value);
      if (!Number.isFinite(mins) || mins < 1 || mins > 180) {
        return showToast("Vui lòng nhập số phút từ 1 đến 180.");
      }
      const rounded = Math.floor(mins);
      PomodoroTimer.setMode(state.timer.mode, rounded);
      showToast(`Đã đặt bộ đếm ${rounded} phút.`);
    });

    // Export JSON
    document.getElementById("export-btn").addEventListener("click", () => {
      const payload = {
        app: "DailyFlow",
        version: 3,
        exportedAt: new Date().toISOString(),
        data: state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json"
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `dailyflow-backup-${getDateKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast("Đã xuất file sao lưu JSON (kèm lịch tuần).");
    });

    // Import JSON
    document.getElementById("import-input").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          const rawState = parsed && parsed.data ? parsed.data : parsed;
          if (!rawState || typeof rawState !== "object" || !Array.isArray(rawState.habits)) {
            throw new Error("Invalid backup structure");
          }
          state = sanitizeImportedState(rawState);
          StateManager.rolloverIfNewDay();
          PomodoroTimer.pause(true);
          StateManager.commit();
          showToast("Đã khôi phục dữ liệu (kèm lịch tuần) thành công!");
        } catch {
          showToast("File JSON không hợp lệ hoặc bị lỗi định dạng.");
        }
      };
      reader.readAsText(file);
      e.target.value = "";
    });
  }

  function init() {
    applyTheme(Storage.loadTheme());
    populateTimeOptions();
    StateManager.rolloverIfNewDay();
    bindEvents();
    PomodoroTimer.init();
    Notifications.init();
    CloudSync.init();
    Renderer.renderAll();
    registerServiceWorker();

    setInterval(() => {
      if (StateManager.rolloverIfNewDay()) {
        Renderer.renderAll();
        showToast("🌅 Chào ngày mới! Thói quen đã được tự động làm mới.");
      } else if (state.plannerView === "day") {
        Renderer.renderPlanner();
      }
    }, 60000);
  }

  document.addEventListener("DOMContentLoaded", init);
})();
