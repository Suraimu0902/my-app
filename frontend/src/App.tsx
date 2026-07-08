import { useState, useEffect } from "react";
import { 
  Plus, Check, Calendar, List, LogOut, 
  ChevronDown, ChevronUp, Trash2, Layers, Lock, 
  ChevronLeft, ChevronRight, Hash, ShieldAlert
} from "lucide-react";

// API Base URL Detection
const API_BASE = window.location.port === "5173" 
  ? "http://localhost:8888/api" 
  : "/api";

interface Room {
  id: number;
  roomName: string;
}

interface User {
  id: number;
  name: string;
  roomId: number | null;
}

interface Category {
  id: number;
  name: string;
  color: string;
}

interface Task {
  id: number;
  title: string;
  description: string | null;
  priority: number; // 1: 最優先, 2: 優先, 3: ゆっくり
  deadline: string;
  completed: boolean;
  categoryId: number;
  category: Category;
  assignees: User[];
}

export default function App() {
  // Authentication State
  const [session, setSession] = useState<{ room: Room; user: User } | null>(null);
  const [isJoinView, setIsJoinView] = useState(true);
  const [roomNameInput, setRoomNameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [usernameInput, setUsernameInput] = useState("");
  const [authError, setAuthError] = useState("");
  const [loading, setLoading] = useState(false);

  // App Data State
  const [users, setUsers] = useState<User[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);

  // Navigation State
  const [viewMode, setViewMode] = useState<"board" | "calendar">("board");
  const [calendarUnit, setCalendarUnit] = useState<"day" | "week" | "month">("month");
  const [currentDate, setCurrentDate] = useState<Date>(new Date());

  // Collapsible States
  const [isCompletedTasksCollapsed, setIsCompletedTasksCollapsed] = useState(true);

  // Modal / Form States
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [pendingTaskToComplete, setPendingTaskToComplete] = useState<Task | null>(null);

  // Task Form State
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskPriority, setTaskPriority] = useState(2);
  const [taskDeadline, setTaskDeadline] = useState("");
  const [taskCategoryId, setTaskCategoryId] = useState("");
  const [taskAssigneeIds, setTaskAssigneeIds] = useState<number[]>([]);

  // Category Form State
  const [categoryName, setCategoryName] = useState("");
  const [categoryColor, setCategoryColor] = useState("#7c5dfa");

  // Member Form State
  const [newMemberName, setNewMemberName] = useState("");

  const presetColors = [
    "#7c5dfa", // Purple
    "#3b82f6", // Blue
    "#10b981", // Emerald
    "#f59e0b", // Amber
    "#ef4444", // Red
    "#ec4899", // Pink
    "#06b6d4", // Cyan
    "#a855f7", // Light Purple
  ];

  // Auto-login on load
  useEffect(() => {
    const savedSession = localStorage.getItem("task_app_session");
    if (savedSession) {
      try {
        setSession(JSON.parse(savedSession));
      } catch (e) {
        localStorage.removeItem("task_app_session");
      }
    }
  }, []);

  // Fetch Room Data when session exists
  useEffect(() => {
    if (!session) return;

    const fetchData = async () => {
      try {
        const [usersRes, categoriesRes, tasksRes] = await Promise.all([
          fetch(`${API_BASE}/rooms/${session.room.id}/users`),
          fetch(`${API_BASE}/rooms/${session.room.id}/categories`),
          fetch(`${API_BASE}/rooms/${session.room.id}/tasks`)
        ]);

        if (usersRes.ok && categoriesRes.ok && tasksRes.ok) {
          const usersData = await usersRes.json();
          const categoriesData = await categoriesRes.json();
          const tasksData = await tasksRes.json();

          setUsers(usersData);
          setCategories(categoriesData);
          setTasks(tasksData);
        }
      } catch (err) {
        console.error("データ取得中にエラーが発生しました:", err);
      }
    };

    fetchData();
    // Poll data every 5 seconds to keep synced in real-time
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, [session]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setLoading(true);

    const endpoint = isJoinView ? "join" : "create";
    try {
      const res = await fetch(`${API_BASE}/rooms/${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          roomName: roomNameInput,
          password: passwordInput,
          username: usernameInput
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "認証エラーが発生しました。");
      }

      setSession(data);
      localStorage.setItem("task_app_session", JSON.stringify(data));
      // Reset inputs
      setRoomNameInput("");
      setPasswordInput("");
      setUsernameInput("");
    } catch (err: any) {
      setAuthError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("task_app_session");
    setSession(null);
    setUsers([]);
    setCategories([]);
    setTasks([]);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !newMemberName.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/rooms/${session.room.id}/users`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newMemberName })
      });

      if (res.ok) {
        const newUser = await res.json();
        setUsers([...users, newUser]);
        setNewMemberName("");
        setShowMemberModal(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !categoryName.trim()) return;

    try {
      const res = await fetch(`${API_BASE}/rooms/${session.room.id}/categories`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: categoryName, color: categoryColor })
      });

      if (res.ok) {
        const newCat = await res.json();
        setCategories([...categories, newCat]);
        setCategoryName("");
        setShowCategoryModal(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !taskTitle.trim() || !taskCategoryId || !taskDeadline) return;

    try {
      const res = await fetch(`${API_BASE}/rooms/${session.room.id}/tasks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          priority: taskPriority,
          deadline: taskDeadline,
          categoryId: parseInt(taskCategoryId),
          assigneeIds: taskAssigneeIds
        })
      });

      if (res.ok) {
        const newTask = await res.json();
        setTasks([newTask, ...tasks]);
        // Reset form
        setTaskTitle("");
        setTaskDesc("");
        setTaskPriority(2);
        setTaskDeadline("");
        setTaskCategoryId("");
        setTaskAssigneeIds([]);
        setShowTaskModal(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleTaskStatus = (task: Task) => {
    if (!task.completed) {
      // Open popup for completion confirmation
      setPendingTaskToComplete(task);
    } else {
      // Revert completion directly
      updateTaskStatus(task.id, false);
    }
  };

  const updateTaskStatus = async (taskId: number, completed: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed })
      });

      if (res.ok) {
        const updatedTask = await res.json();
        setTasks(tasks.map(t => t.id === taskId ? updatedTask : t));
        setPendingTaskToComplete(null);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTask = async (taskId: number) => {
    if (!window.confirm("このタスクを削除してもよろしいですか？")) return;
    try {
      const res = await fetch(`${API_BASE}/tasks/${taskId}`, {
        method: "DELETE"
      });

      if (res.ok) {
        setTasks(tasks.filter(t => t.id !== taskId));
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Calendar calculations
  const getDaysInMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  };

  const getFirstDayOfMonth = (date: Date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay();
  };

  const navigateCalendar = (direction: "prev" | "next") => {
    const amount = direction === "prev" ? -1 : 1;
    const newDate = new Date(currentDate);

    if (calendarUnit === "month") {
      newDate.setMonth(newDate.getMonth() + amount);
    } else if (calendarUnit === "week") {
      newDate.setDate(newDate.getDate() + amount * 7);
    } else {
      newDate.setDate(newDate.getDate() + amount);
    }
    setCurrentDate(newDate);
  };

  const getWeekDays = (date: Date) => {
    const currentDay = date.getDay();
    const startOfWeek = new Date(date);
    startOfWeek.setDate(date.getDate() - currentDay);
    
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(startOfWeek);
      d.setDate(startOfWeek.getDate() + i);
      days.push(d);
    }
    return days;
  };

  const isSameDay = (d1: Date, d2: Date) => {
    return d1.getFullYear() === d2.getFullYear() &&
           d1.getMonth() === d2.getMonth() &&
           d1.getDate() === d2.getDate();
  };

  // Auth View Render
  if (!session) {
    return (
      <div style={{
        height: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        background: "radial-gradient(circle at center, #1c1e2b 0%, #0d0e12 100%)"
      }}>
        <div className="glass-panel animate-scale" style={{
          width: "100%",
          maxWidth: "420px",
          padding: "36px",
          borderRadius: "var(--radius-lg)",
          boxShadow: "var(--shadow-lg)",
          position: "relative",
          overflow: "hidden"
        }}>
          {/* Subtle Glow Background Effect */}
          <div style={{
            position: "absolute",
            top: "-50px",
            right: "-50px",
            width: "150px",
            height: "150px",
            background: "var(--color-primary)",
            filter: "blur(70px)",
            opacity: 0.3,
            zIndex: 0
          }}></div>

          <div style={{ textAlign: "center", marginBottom: "28px", position: "relative", zIndex: 1 }}>
            <h1 style={{ fontSize: "28px", fontWeight: 700, letterSpacing: "-0.5px" }}>
              <span style={{ color: "var(--color-primary)" }}>Task</span>Sync
            </h1>
            <p style={{ color: "var(--text-muted)", fontSize: "14px", marginTop: "4px" }}>
              部屋を共有してリアルタイムタスク管理
            </p>
          </div>

          <form onSubmit={handleAuth} style={{ position: "relative", zIndex: 1, display: "flex", flexDirection: "column", gap: "16px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 500 }}>
                ユーザー名
              </label>
              <input
                type="text"
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="例: たろう"
                required
                style={{
                  width: "100%",
                  padding: "12px 14px",
                  borderRadius: "var(--radius-md)",
                  border: "1px solid var(--border-color)",
                  backgroundColor: "var(--bg-input)",
                  outline: "none"
                }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 500 }}>
                部屋名
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="text"
                  value={roomNameInput}
                  onChange={(e) => setRoomNameInput(e.target.value)}
                  placeholder="共有する部屋の名前"
                  required
                  style={{
                    width: "100%",
                    padding: "12px 14px 12px 38px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none"
                  }}
                />
                <Hash size={16} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "var(--text-dark)" }} />
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px", fontWeight: 500 }}>
                部屋のパスワード
              </label>
              <div style={{ position: "relative" }}>
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="入室用パスワード (4桁など)"
                  required
                  style={{
                    width: "100%",
                    padding: "12px 14px 12px 38px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none"
                  }}
                />
                <Lock size={15} style={{ position: "absolute", left: "14px", top: "50%", transform: "translateY(-50%)", color: "var(--text-dark)" }} />
              </div>
            </div>

            {authError && (
              <div style={{
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                color: "#fca5a5",
                padding: "10px 12px",
                borderRadius: "var(--radius-sm)",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                border: "1px solid rgba(239, 68, 68, 0.2)"
              }}>
                <ShieldAlert size={16} />
                <span>{authError}</span>
              </div>
            )}

            <button type="submit" disabled={loading} className="glow-btn" style={{
              width: "100%",
              padding: "12px",
              marginTop: "8px",
              fontSize: "15px",
              color: "white"
            }}>
              {loading ? "認証中..." : (isJoinView ? "部屋に入る" : "部屋を新規作成する")}
            </button>
          </form>

          <div style={{ textAlign: "center", marginTop: "24px", position: "relative", zIndex: 1 }}>
            <span style={{ color: "var(--text-muted)", fontSize: "13px" }}>
              {isJoinView ? "新しい部屋を作りますか？" : "既存の部屋に入りますか？"}
            </span>
            <button 
              onClick={() => { setIsJoinView(!isJoinView); setAuthError(""); }}
              style={{
                background: "none",
                border: "none",
                color: "var(--color-primary)",
                fontWeight: 600,
                fontSize: "13px",
                marginLeft: "6px",
                cursor: "pointer"
              }}
            >
              {isJoinView ? "部屋を作成" : "部屋に入室"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard Main View
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* 1. Sidebar */}
      <div className="glass-panel" style={{
        width: "260px",
        flexShrink: 0,
        backgroundColor: "var(--bg-sidebar)",
        borderRight: "1px solid var(--border-color)",
        display: "flex",
        flexDirection: "column"
      }}>
        {/* Sidebar Header */}
        <div style={{
          padding: "24px 20px",
          borderBottom: "1px solid var(--border-color)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <div>
            <h2 style={{ fontSize: "16px", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}>
              <span style={{ color: "var(--color-primary)" }}>#</span>{session.room.roomName}
            </h2>
            <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "2px" }}>
              User: <span style={{ color: "var(--text-main)", fontWeight: 500 }}>{session.user.name}</span>
            </p>
          </div>
          <button 
            onClick={handleLogout} 
            className="secondary-btn" 
            title="ログアウト"
            style={{
              padding: "6px 8px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              border: "none"
            }}
          >
            <LogOut size={16} style={{ color: "var(--text-muted)" }} />
          </button>
        </div>

        {/* Sidebar Content */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px 14px", display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Navigation Mode */}
          <div>
            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dark)", letterSpacing: "1px", textTransform: "uppercase", paddingLeft: "6px" }}>
              表示モード
            </span>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px", marginTop: "8px" }}>
              <button 
                onClick={() => setViewMode("board")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  border: "none",
                  background: viewMode === "board" ? "rgba(124, 93, 250, 0.15)" : "transparent",
                  color: viewMode === "board" ? "var(--color-primary-hover)" : "var(--text-muted)",
                  fontWeight: viewMode === "board" ? 600 : 400,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "var(--transition-fast)"
                }}
              >
                <List size={18} />
                <span>タスクボード</span>
              </button>
              <button 
                onClick={() => setViewMode("calendar")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: "var(--radius-md)",
                  border: "none",
                  background: viewMode === "calendar" ? "rgba(124, 93, 250, 0.15)" : "transparent",
                  color: viewMode === "calendar" ? "var(--color-primary-hover)" : "var(--text-muted)",
                  fontWeight: viewMode === "calendar" ? 600 : 400,
                  cursor: "pointer",
                  textAlign: "left",
                  transition: "var(--transition-fast)"
                }}
              >
                <Calendar size={18} />
                <span>カレンダー表示</span>
              </button>
            </div>
          </div>

          {/* Members section */}
          <div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingLeft: "6px" }}>
              <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-dark)", letterSpacing: "1px", textTransform: "uppercase" }}>
                メンバー ({users.length})
              </span>
              <button 
                onClick={() => setShowMemberModal(true)}
                style={{ background: "none", border: "none", color: "var(--color-primary)", cursor: "pointer", display: "flex" }}
              >
                <Plus size={14} />
              </button>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px", marginTop: "10px" }}>
              {users.map(u => (
                <div key={u.id} style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "6px 8px",
                  borderRadius: "var(--radius-sm)",
                  fontSize: "14px",
                  color: u.name === session.user.name ? "var(--color-primary-hover)" : "var(--text-main)"
                }}>
                  <div style={{
                    width: "24px",
                    height: "24px",
                    borderRadius: "50%",
                    backgroundColor: u.name === session.user.name ? "var(--color-primary)" : "var(--bg-card-hover)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "11px",
                    fontWeight: 600,
                    color: "white"
                  }}>
                    {u.name.charAt(0)}
                  </div>
                  <span>{u.name} {u.name === session.user.name ? " (あなた)" : ""}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Main Area */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", backgroundColor: "var(--bg-main)" }}>
        {/* Main Header */}
        <div style={{
          height: "64px",
          padding: "0 28px",
          borderBottom: "1px solid var(--border-color)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between"
        }}>
          <h1 style={{ fontSize: "18px", fontWeight: 600 }}>
            {viewMode === "board" ? "タスクボード" : "タスクカレンダー"}
          </h1>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {viewMode === "calendar" && (
              <div style={{ display: "flex", background: "var(--bg-input)", borderRadius: "var(--radius-md)", padding: "2px", border: "1px solid var(--border-color)" }}>
                {(["day", "week", "month"] as const).map(unit => (
                  <button
                    key={unit}
                    onClick={() => setCalendarUnit(unit)}
                    style={{
                      padding: "6px 12px",
                      fontSize: "12px",
                      borderRadius: "var(--radius-sm)",
                      border: "none",
                      background: calendarUnit === unit ? "var(--color-primary)" : "transparent",
                      color: calendarUnit === unit ? "white" : "var(--text-muted)",
                      fontWeight: 500,
                      cursor: "pointer",
                      textTransform: "capitalize"
                    }}
                  >
                    {unit === "day" ? "1日" : unit === "week" ? "1週間" : "1ヶ月"}
                  </button>
                ))}
              </div>
            )}

            <button 
              onClick={() => setShowTaskModal(true)} 
              className="glow-btn"
              style={{
                padding: "8px 16px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                color: "white",
                fontSize: "13px"
              }}
            >
              <Plus size={16} />
              <span>タスク作成</span>
            </button>

            <button 
              onClick={() => setShowCategoryModal(true)} 
              className="secondary-btn"
              style={{
                padding: "8px 16px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                fontSize: "13px"
              }}
            >
              <Layers size={16} />
              <span>カテゴリ追加</span>
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div style={{ flex: 1, overflowY: "auto", padding: "28px" }}>
          {viewMode === "board" ? (
            /* Board View */
            <div style={{ display: "flex", flexDirection: "column", gap: "32px" }}>
              {categories.length === 0 ? (
                <div style={{ textAlign: "center", padding: "48px 0", color: "var(--text-muted)" }}>
                  <Layers size={48} style={{ strokeWidth: 1.5, color: "var(--text-dark)", marginBottom: "12px" }} />
                  <p>カテゴリーがまだありません。右上の「カテゴリ追加」から作成してください。</p>
                </div>
              ) : (
                categories.map(cat => {
                  const catTasks = tasks.filter(t => t.categoryId === cat.id && !t.completed);

                  return (
                    <div key={cat.id} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {/* Slim Category Bar (Discord channel category like) */}
                      <div style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        borderLeft: `3px solid ${cat.color}`,
                        paddingLeft: "10px",
                        paddingTop: "4px",
                        paddingBottom: "4px"
                      }}>
                        <span style={{ fontSize: "14px", fontWeight: 700, color: "var(--text-main)", letterSpacing: "0.5px" }}>
                          {cat.name}
                        </span>
                        <span style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          backgroundColor: "var(--bg-input)",
                          padding: "1px 6px",
                          borderRadius: "var(--radius-sm)",
                          color: "var(--text-muted)"
                        }}>
                          {catTasks.length}
                        </span>
                      </div>

                      {/* Tasks Grid */}
                      <div style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                        gap: "16px"
                      }}>
                        {catTasks.length === 0 ? (
                          <div style={{
                            gridColumn: "1/-1",
                            padding: "20px",
                            borderRadius: "var(--radius-md)",
                            border: "1px dashed var(--border-color)",
                            textAlign: "center",
                            color: "var(--text-dark)",
                            fontSize: "13px"
                          }}>
                            このカテゴリーに進行中のタスクはありません
                          </div>
                        ) : (
                          catTasks.map(task => (
                            <div 
                              key={task.id} 
                              className="glass-panel"
                              style={{
                                padding: "18px",
                                borderRadius: "var(--radius-md)",
                                position: "relative",
                                display: "flex",
                                flexDirection: "column",
                                gap: "12px",
                                borderLeft: `4px solid ${task.priority === 1 ? "var(--priority-1-border)" : task.priority === 2 ? "var(--priority-2-border)" : "var(--priority-3-border)"}`,
                                transition: "transform var(--transition-fast), background-color var(--transition-fast)",
                              }}
                            >
                              {/* Top Bar: Checkbox & Options */}
                              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                                <div 
                                  onClick={() => handleToggleTaskStatus(task)}
                                  className={`custom-checkbox ${task.completed ? "checked" : ""}`}
                                >
                                  <Check />
                                </div>
                                <div style={{ display: "flex", gap: "6px" }}>
                                  <span className={`badge badge-p${task.priority}`}>
                                    {task.priority === 1 ? "最優先" : task.priority === 2 ? "優先" : "ゆっくり"}
                                  </span>
                                  <button 
                                    onClick={() => handleDeleteTask(task.id)}
                                    style={{
                                      background: "none",
                                      border: "none",
                                      color: "var(--text-dark)",
                                      cursor: "pointer",
                                      padding: "2px"
                                    }}
                                    title="タスク削除"
                                  >
                                    <Trash2 size={14} className="trash-icon" style={{ transition: "color var(--transition-fast)" }} />
                                  </button>
                                </div>
                              </div>

                              {/* Task Info */}
                              <div>
                                <h4 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-main)" }}>
                                  {task.title}
                                </h4>
                                {task.description && (
                                  <p style={{ fontSize: "12px", color: "var(--text-muted)", marginTop: "4px", whiteSpace: "pre-wrap" }}>
                                    {task.description}
                                  </p>
                                )}
                              </div>

                              {/* Assignees (Display condition request) */}
                              {task.assignees && task.assignees.length > 0 && (
                                <div style={{
                                  fontSize: "12px",
                                  color: "var(--color-primary-hover)",
                                  fontWeight: 500,
                                  backgroundColor: "rgba(124, 93, 250, 0.08)",
                                  padding: "6px 10px",
                                  borderRadius: "var(--radius-sm)",
                                  marginTop: "4px"
                                }}>
                                  👥 {task.assignees.map(a => `「${a.name}」`).join(", ")}さんが必要なタスク
                                </div>
                              )}

                              {/* Footer: Due Date */}
                              <div style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                                fontSize: "11px",
                                color: "var(--text-dark)",
                                marginTop: "auto",
                                borderTop: "1px solid rgba(255, 255, 255, 0.03)",
                                paddingTop: "8px"
                              }}>
                                <Calendar size={12} />
                                <span>期日: {new Date(task.deadline).toLocaleDateString("ja-JP")}</span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Collapsible Completed Tasks Section */}
              <div style={{ marginTop: "16px", borderTop: "1px solid var(--border-color)", paddingTop: "24px" }}>
                <button
                  onClick={() => setIsCompletedTasksCollapsed(!isCompletedTasksCollapsed)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "none",
                    border: "none",
                    fontSize: "14px",
                    fontWeight: 600,
                    color: "var(--text-muted)",
                    cursor: "pointer",
                    padding: "4px 8px",
                    borderRadius: "var(--radius-sm)"
                  }}
                >
                  {isCompletedTasksCollapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
                  <span>完了済みのタスク ({tasks.filter(t => t.completed).length})</span>
                </button>

                {!isCompletedTasksCollapsed && (
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                    gap: "16px",
                    marginTop: "16px"
                  }}>
                    {tasks.filter(t => t.completed).length === 0 ? (
                      <p style={{ color: "var(--text-dark)", fontSize: "13px", paddingLeft: "8px" }}>完了したタスクはありません</p>
                    ) : (
                      tasks.filter(t => t.completed).map(task => (
                        <div 
                          key={task.id} 
                          className="glass-panel"
                          style={{
                            padding: "18px",
                            borderRadius: "var(--radius-md)",
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                            opacity: 0.6,
                            borderLeft: "4px solid var(--border-color)",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
                            <div 
                              onClick={() => handleToggleTaskStatus(task)}
                              className="custom-checkbox checked"
                              style={{ backgroundColor: "var(--text-dark)", borderColor: "var(--text-dark)" }}
                            >
                              <Check />
                            </div>
                            <button 
                              onClick={() => handleDeleteTask(task.id)}
                              style={{ background: "none", border: "none", color: "var(--text-dark)", cursor: "pointer", padding: "2px" }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          <div>
                            <h4 style={{ fontSize: "15px", fontWeight: 600, color: "var(--text-muted)", textDecoration: "line-through" }}>
                              {task.title}
                            </h4>
                          </div>

                          {task.assignees && task.assignees.length > 0 && (
                            <div style={{ fontSize: "11px", color: "var(--text-dark)" }}>
                              👥 担当: {task.assignees.map(a => a.name).join(", ")}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* Calendar View */
            <div style={{ display: "flex", flexDirection: "column", gap: "20px", height: "100%" }}>
              {/* Calendar Controls */}
              <div style={{ display: "flex", alignItems: "center", gap: "16px", justifyContent: "space-between" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <button onClick={() => navigateCalendar("prev")} className="secondary-btn" style={{ padding: "6px 10px", display: "flex" }}>
                    <ChevronLeft size={16} />
                  </button>
                  <h3 style={{ fontSize: "16px", fontWeight: 600 }}>
                    {calendarUnit === "month" && currentDate.toLocaleDateString("ja-JP", { year: "numeric", month: "long" })}
                    {calendarUnit === "week" && `W: ${getWeekDays(currentDate)[0].toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" })} 〜 ${getWeekDays(currentDate)[6].toLocaleDateString("ja-JP", { month: "numeric", day: "numeric" })}`}
                    {calendarUnit === "day" && currentDate.toLocaleDateString("ja-JP", { year: "numeric", month: "long", day: "numeric", weekday: "short" })}
                  </h3>
                  <button onClick={() => navigateCalendar("next")} className="secondary-btn" style={{ padding: "6px 10px", display: "flex" }}>
                    <ChevronRight size={16} />
                  </button>
                </div>
                <button 
                  onClick={() => setCurrentDate(new Date())} 
                  className="secondary-btn" 
                  style={{ padding: "6px 12px", fontSize: "12px" }}
                >
                  今日
                </button>
              </div>

              {/* Calendar View Elements */}
              {calendarUnit === "month" ? (
                /* Month View Grid */
                <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  {/* Days of Week Header */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px" }}>
                    {["日", "月", "火", "水", "木", "金", "土"].map((day, idx) => (
                      <div key={idx} style={{
                        textAlign: "center",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: idx === 0 ? "var(--color-danger)" : idx === 6 ? "var(--color-primary-hover)" : "var(--text-muted)"
                      }}>
                        {day}
                      </div>
                    ))}
                  </div>

                  {/* Days Grid */}
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gridAutoRows: "minmax(100px, 1fr)", gap: "1px", backgroundColor: "var(--border-color)", marginTop: "1px" }}>
                    {(() => {
                      const days: React.ReactNode[] = [];
                      const daysInMonth = getDaysInMonth(currentDate);
                      const firstDay = getFirstDayOfMonth(currentDate);

                      // Padding for prev month days
                      for (let i = 0; i < firstDay; i++) {
                        days.push(<div key={`empty-${i}`} style={{ backgroundColor: "var(--bg-main)" }}></div>);
                      }

                      // Main days
                      for (let day = 1; day <= daysInMonth; day++) {
                        const cellDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), day);
                        const isToday = isSameDay(cellDate, new Date());
                        const dayTasks = tasks.filter(t => isSameDay(new Date(t.deadline), cellDate));

                        days.push(
                          <div key={`day-${day}`} style={{
                            backgroundColor: isToday ? "rgba(124, 93, 250, 0.05)" : "var(--bg-main)",
                            padding: "8px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                            border: isToday ? "1.5px solid var(--color-primary)" : "none"
                          }}>
                            <span style={{
                              fontSize: "12px",
                              fontWeight: 600,
                              color: isToday ? "var(--color-primary-hover)" : "var(--text-main)"
                            }}>
                              {day}
                            </span>
                            <div style={{ display: "flex", flexDirection: "column", gap: "2px", overflowY: "auto", flex: 1 }}>
                              {dayTasks.map(t => (
                                <div key={t.id} style={{
                                  fontSize: "10px",
                                  padding: "2px 4px",
                                  borderRadius: "3px",
                                  backgroundColor: t.completed ? "var(--bg-input)" : t.category.color + "1a",
                                  color: t.completed ? "var(--text-dark)" : "var(--text-main)",
                                  borderLeft: `2.5px solid ${t.completed ? "var(--text-dark)" : t.category.color}`,
                                  textDecoration: t.completed ? "line-through" : "none",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis"
                                }} title={t.title}>
                                  {t.title}
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      }
                      return days;
                    })()}
                  </div>
                </div>
              ) : (
                /* Day / Week View: Priority Vertical Alignment requested */
                <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
                  {/* Grid Columns depending on Day or Week */}
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: calendarUnit === "week" ? "repeat(7, 1fr)" : "1fr",
                    gap: "12px",
                    flex: 1
                  }}>
                    {(calendarUnit === "week" ? getWeekDays(currentDate) : [currentDate]).map((cellDate, idx) => {
                      const isToday = isSameDay(cellDate, new Date());
                      // Filter and Sort: Priority 1 (Most Urgent) -> 2 -> 3
                      const dayTasks = tasks.filter(t => isSameDay(new Date(t.deadline), cellDate));
                      const sortedTasks = [...dayTasks].sort((a, b) => a.priority - b.priority);

                      return (
                        <div key={idx} style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "12px",
                          padding: "16px",
                          borderRadius: "var(--radius-md)",
                          backgroundColor: "rgba(25, 27, 34, 0.4)",
                          border: isToday ? "1px solid var(--color-primary)" : "1px solid var(--border-color)",
                          minHeight: "400px"
                        }}>
                          {/* Column Header */}
                          <div style={{ textAlign: "center", borderBottom: "1px solid var(--border-color)", paddingBottom: "8px" }}>
                            <span style={{ fontSize: "11px", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                              {cellDate.toLocaleDateString("ja-JP", { weekday: "short" })}
                            </span>
                            <h4 style={{
                              fontSize: "18px",
                              fontWeight: 700,
                              color: isToday ? "var(--color-primary-hover)" : "var(--text-main)"
                            }}>
                              {cellDate.getDate()}
                            </h4>
                          </div>

                          {/* Sorted Task Cards aligned vertically */}
                          <div style={{ display: "flex", flexDirection: "column", gap: "10px", flex: 1, overflowY: "auto" }}>
                            {sortedTasks.length === 0 ? (
                              <div style={{
                                margin: "auto 0",
                                textAlign: "center",
                                color: "var(--text-dark)",
                                fontSize: "12px"
                              }}>
                                予定なし
                              </div>
                            ) : (
                              sortedTasks.map(task => (
                                <div key={task.id} style={{
                                  padding: "12px",
                                  borderRadius: "var(--radius-sm)",
                                  backgroundColor: "var(--bg-card)",
                                  borderLeft: `3px solid ${task.priority === 1 ? "var(--priority-1-border)" : task.priority === 2 ? "var(--priority-2-border)" : "var(--priority-3-border)"}`,
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "6px",
                                  opacity: task.completed ? 0.5 : 1
                                }}>
                                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                    <span className={`badge badge-p${task.priority}`} style={{ fontSize: "9px" }}>
                                      P{task.priority}
                                    </span>
                                    <span style={{
                                      fontSize: "10px",
                                      color: task.category.color,
                                      fontWeight: 600,
                                      backgroundColor: task.category.color + "1a",
                                      padding: "1px 5px",
                                      borderRadius: "3px"
                                    }}>
                                      {task.category.name}
                                    </span>
                                  </div>
                                  <span style={{
                                    fontSize: "13px",
                                    fontWeight: 600,
                                    color: task.completed ? "var(--text-muted)" : "var(--text-main)",
                                    textDecoration: task.completed ? "line-through" : "none"
                                  }}>
                                    {task.title}
                                  </span>
                                  {task.assignees && task.assignees.length > 0 && (
                                    <span style={{ fontSize: "10px", color: "var(--color-primary-hover)" }}>
                                      👥 {task.assignees.map(a => a.name).join(", ")}
                                    </span>
                                  )}
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Modal Dialogs */}

      {/* A. Task Create Modal */}
      {showTaskModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 100,
          padding: "20px"
        }}>
          <div className="glass-panel animate-scale" style={{
            width: "100%",
            maxWidth: "500px",
            padding: "28px",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-lg)"
          }}>
            <h3 style={{ fontSize: "18px", fontWeight: 700, marginBottom: "20px" }}>新しいタスクを追加</h3>
            <form onSubmit={handleCreateTask} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>タスク名 *</label>
                <input
                  type="text"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="例: 設計書の作成"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>詳細</label>
                <textarea
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="タスクの詳細を入力してください"
                  rows={3}
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none",
                    resize: "none"
                  }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>カテゴリー *</label>
                  <select
                    value={taskCategoryId}
                    onChange={(e) => setTaskCategoryId(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--border-color)",
                      backgroundColor: "var(--bg-input)",
                      outline: "none"
                    }}
                  >
                    <option value="">選択してください</option>
                    {categories.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>期日 *</label>
                  <input
                    type="date"
                    value={taskDeadline}
                    onChange={(e) => setTaskDeadline(e.target.value)}
                    required
                    style={{
                      width: "100%",
                      padding: "10px 12px",
                      borderRadius: "var(--radius-md)",
                      border: "1px solid var(--border-color)",
                      backgroundColor: "var(--bg-input)",
                      outline: "none"
                    }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>優先度 *</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  {[
                    { val: 1, label: "最優先事項", class: "badge-p1" },
                    { val: 2, label: "優先事項", class: "badge-p2" },
                    { val: 3, label: "ゆっくり", class: "badge-p3" }
                  ].map(p => (
                    <button
                      key={p.val}
                      type="button"
                      onClick={() => setTaskPriority(p.val)}
                      style={{
                        flex: 1,
                        padding: "8px",
                        borderRadius: "var(--radius-md)",
                        border: "1px solid var(--border-color)",
                        backgroundColor: taskPriority === p.val ? "var(--bg-card-hover)" : "var(--bg-input)",
                        borderColor: taskPriority === p.val ? "var(--color-primary)" : "var(--border-color)",
                        cursor: "pointer",
                        fontWeight: 500
                      }}
                    >
                      <span className={`badge ${p.class}`} style={{ fontSize: "11px" }}>{p.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>担当メンバー (複数選択可)</label>
                <div style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "6px",
                  maxHeight: "100px",
                  overflowY: "auto",
                  padding: "8px",
                  border: "1px solid var(--border-color)",
                  borderRadius: "var(--radius-md)",
                  backgroundColor: "var(--bg-input)"
                }}>
                  {users.map(u => {
                    const isAssigned = taskAssigneeIds.includes(u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          if (isAssigned) {
                            setTaskAssigneeIds(taskAssigneeIds.filter(id => id !== u.id));
                          } else {
                            setTaskAssigneeIds([...taskAssigneeIds, u.id]);
                          }
                        }}
                        style={{
                          padding: "4px 10px",
                          borderRadius: "var(--radius-full)",
                          border: "none",
                          fontSize: "12px",
                          cursor: "pointer",
                          backgroundColor: isAssigned ? "var(--color-primary)" : "var(--bg-card-hover)",
                          color: "white",
                          transition: "var(--transition-fast)"
                        }}
                      >
                        {u.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                <button 
                  type="button" 
                  onClick={() => setShowTaskModal(false)} 
                  className="secondary-btn"
                  style={{ flex: 1, padding: "10px" }}
                >
                  キャンセル
                </button>
                <button 
                  type="submit" 
                  className="glow-btn"
                  style={{ flex: 1, padding: "10px", color: "white" }}
                >
                  作成する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* B. Category Create Modal */}
      {showCategoryModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 100,
          padding: "20px"
        }}>
          <div className="glass-panel animate-scale" style={{
            width: "100%",
            maxWidth: "400px",
            padding: "28px",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-lg)"
          }}>
            <h3 style={{ fontSize: "18px", fontWeight: 700, marginBottom: "20px" }}>新しいカテゴリを追加</h3>
            <form onSubmit={handleCreateCategory} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>カテゴリ名 *</label>
                <input
                  type="text"
                  value={categoryName}
                  onChange={(e) => setCategoryName(e.target.value)}
                  placeholder="例: フロントエンド, 企画"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none"
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "8px" }}>カラー *</label>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px" }}>
                  {presetColors.map(color => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setCategoryColor(color)}
                      style={{
                        aspectRatio: "1",
                        borderRadius: "var(--radius-md)",
                        backgroundColor: color,
                        border: categoryColor === color ? "3px solid white" : "none",
                        cursor: "pointer",
                        transition: "transform var(--transition-fast)"
                      }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                <button 
                  type="button" 
                  onClick={() => setShowCategoryModal(false)} 
                  className="secondary-btn"
                  style={{ flex: 1, padding: "10px" }}
                >
                  キャンセル
                </button>
                <button 
                  type="submit" 
                  className="glow-btn"
                  style={{ flex: 1, padding: "10px", color: "white" }}
                >
                  作成する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* C. Member Add Modal */}
      {showMemberModal && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(4px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 100,
          padding: "20px"
        }}>
          <div className="glass-panel animate-scale" style={{
            width: "100%",
            maxWidth: "400px",
            padding: "28px",
            borderRadius: "var(--radius-lg)",
            boxShadow: "var(--shadow-lg)"
          }}>
            <h3 style={{ fontSize: "18px", fontWeight: 700, marginBottom: "20px" }}>メンバーを登録</h3>
            <form onSubmit={handleAddMember} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", color: "var(--text-muted)", marginBottom: "6px" }}>メンバーの名前 *</label>
                <input
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  placeholder="例: はなこ"
                  required
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: "var(--radius-md)",
                    border: "1px solid var(--border-color)",
                    backgroundColor: "var(--bg-input)",
                    outline: "none"
                  }}
                />
              </div>

              <div style={{ display: "flex", gap: "12px", marginTop: "12px" }}>
                <button 
                  type="button" 
                  onClick={() => setShowMemberModal(false)} 
                  className="secondary-btn"
                  style={{ flex: 1, padding: "10px" }}
                >
                  キャンセル
                </button>
                <button 
                  type="submit" 
                  className="glow-btn"
                  style={{ flex: 1, padding: "10px", color: "white" }}
                >
                  登録する
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* D. Custom Completion Confirmation Popup requested */}
      {pendingTaskToComplete && (
        <div style={{
          position: "fixed",
          inset: 0,
          backgroundColor: "rgba(0, 0, 0, 0.7)",
          backdropFilter: "blur(6px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 200,
          padding: "20px"
        }}>
          <div className="glass-panel animate-scale" style={{
            width: "100%",
            maxWidth: "360px",
            padding: "32px",
            borderRadius: "var(--radius-lg)",
            boxShadow: "0 20px 25px -5px rgba(0,0,0,0.5)",
            textAlign: "center"
          }}>
            <div style={{
              width: "48px",
              height: "48px",
              borderRadius: "50%",
              backgroundColor: "rgba(124, 93, 250, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              margin: "0 auto 16px auto",
              color: "var(--color-primary-hover)"
            }}>
              <Check size={24} style={{ strokeWidth: 3 }} />
            </div>

            <h3 style={{ fontSize: "17px", fontWeight: 700, color: "var(--text-main)", marginBottom: "8px" }}>
              タスクは完了しましたか？
            </h3>
            
            <p style={{ fontSize: "13px", color: "var(--text-muted)", marginBottom: "24px" }}>
              「{pendingTaskToComplete.title}」を完了済みリストに移動します。
            </p>

            <div style={{ display: "flex", gap: "12px" }}>
              <button 
                onClick={() => setPendingTaskToComplete(null)} 
                className="secondary-btn"
                style={{ flex: 1, padding: "10px 14px", fontSize: "14px", fontWeight: 500 }}
              >
                いいえ
              </button>
              <button 
                onClick={() => updateTaskStatus(pendingTaskToComplete.id, true)} 
                className="glow-btn"
                style={{ 
                  flex: 1, 
                  padding: "10px 14px", 
                  fontSize: "14px", 
                  color: "white", 
                  fontWeight: 600
                }}
              >
                はい
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
