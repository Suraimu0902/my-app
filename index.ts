import "dotenv/config";
import express from "express";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// DB 接続の準備
const pool = new Pool({ 
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false
  }
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter, log: ["query"] });

const app = express();
const PORT = process.env.PORT || 8888;

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// EJSは下位互換性とデバッグ用に残しつつ、APIとReact用の静的ファイル配信を設定します。
app.set("view engine", "ejs");
app.set("views", "./views");

// API ルート

// 1. 部屋の新規作成
app.post("/api/rooms/create", async (req, res) => {
  const { roomName, password, username } = req.body;
  if (!roomName || !password || !username) {
    return res.status(400).json({ error: "部屋名、パスワード、ユーザー名は必須です。" });
  }

  try {
    // 既存の部屋チェック
    const existingRoom = await prisma.room.findUnique({
      where: { roomName },
    });
    if (existingRoom) {
      return res.status(400).json({ error: "その部屋名は既に使われています。" });
    }

    // 部屋とユーザーを同時に作成
    const room = await prisma.room.create({
      data: {
        roomName,
        password: String(password),
      },
    });

    const user = await prisma.user.create({
      data: {
        name: username,
        roomId: room.id,
      },
    });

    res.status(201).json({ room, user });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({ error: "部屋の作成中にエラーが発生しました。" });
  }
});

// 2. 部屋への入室
app.post("/api/rooms/join", async (req, res) => {
  const { roomName, password, username } = req.body;
  if (!roomName || !password || !username) {
    return res.status(400).json({ error: "部屋名、パスワード、ユーザー名は必須です。" });
  }

  try {
    const room = await prisma.room.findUnique({
      where: { roomName },
    });
    if (!room) {
      return res.status(404).json({ error: "指定された部屋が見つかりません。" });
    }

    if (room.password !== String(password)) {
      return res.status(401).json({ error: "パスワードが正しくありません。" });
    }

    // ユーザーが部屋に既に存在するか確認、なければ作成
    let user = await prisma.user.findFirst({
      where: {
        name: username,
        roomId: room.id,
      },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          name: username,
          roomId: room.id,
        },
      });
    }

    res.json({ room, user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "入室処理中にエラーが発生しました。" });
  }
});

// 3. 部屋のメンバー（ユーザー）一覧の取得
app.get("/api/rooms/:roomId/users", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  try {
    const users = await prisma.user.findMany({
      where: { roomId },
      orderBy: { createdAt: "asc" },
    });
    res.json(users);
  } catch (error) {
    res.status(500).json({ error: "ユーザー一覧の取得に失敗しました。" });
  }
});

// 4. 部屋のメンバー（ユーザー）の新規登録
app.post("/api/rooms/:roomId/users", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: "名前は必須です。" });
  }

  try {
    const user = await prisma.user.create({
      data: {
        name,
        roomId,
      },
    });
    res.status(201).json(user);
  } catch (error) {
    res.status(500).json({ error: "ユーザーの作成に失敗しました。" });
  }
});

// 5. カテゴリー一覧の取得
app.get("/api/rooms/:roomId/categories", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  try {
    const categories = await prisma.category.findMany({
      where: { roomId },
      orderBy: { createdAt: "asc" },
    });
    res.json(categories);
  } catch (error) {
    res.status(500).json({ error: "カテゴリーの取得に失敗しました。" });
  }
});

// 6. カテゴリーの新規追加
app.post("/api/rooms/:roomId/categories", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  const { name, color } = req.body;
  if (!name || !color) {
    return res.status(400).json({ error: "カテゴリー名とカラーは必須です。" });
  }

  try {
    const category = await prisma.category.create({
      data: {
        name,
        color,
        roomId,
      },
    });
    res.status(201).json(category);
  } catch (error) {
    res.status(500).json({ error: "カテゴリーの追加に失敗しました。" });
  }
});

// 7. タスク一覧の取得（カテゴリーと担当メンバーを含む）
app.get("/api/rooms/:roomId/tasks", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  try {
    const tasks = await prisma.task.findMany({
      where: { roomId },
      include: {
        category: true,
        assignees: true,
      },
      orderBy: { createdAt: "desc" },
    });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ error: "タスクの取得に失敗しました。" });
  }
});

// 8. タスクの新規作成
app.post("/api/rooms/:roomId/tasks", async (req, res) => {
  const roomId = parseInt(req.params.roomId);
  const { title, description, priority, deadline, categoryId, assigneeIds } = req.body;

  if (!title || !priority || !deadline || !categoryId) {
    return res.status(400).json({ error: "タイトル、優先度、期日、カテゴリーは必須です。" });
  }

  try {
    const task = await prisma.task.create({
      data: {
        title,
        description,
        priority: parseInt(priority),
        deadline: new Date(deadline),
        roomId,
        categoryId: parseInt(categoryId),
        assignees: assigneeIds && assigneeIds.length > 0 
          ? { connect: assigneeIds.map((id: number) => ({ id })) } 
          : undefined,
      },
      include: {
        category: true,
        assignees: true,
      },
    });
    res.status(201).json(task);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "タスクの作成に失敗しました。" });
  }
});

// 9. タスクのステータス・内容の更新
app.patch("/api/tasks/:taskId", async (req, res) => {
  const taskId = parseInt(req.params.taskId);
  const { title, description, priority, deadline, completed, categoryId, assigneeIds } = req.body;

  try {
    const dataToUpdate: any = {};
    if (title !== undefined) dataToUpdate.title = title;
    if (description !== undefined) dataToUpdate.description = description;
    if (priority !== undefined) dataToUpdate.priority = parseInt(priority);
    if (deadline !== undefined) dataToUpdate.deadline = new Date(deadline);
    if (completed !== undefined) dataToUpdate.completed = completed;
    if (categoryId !== undefined) dataToUpdate.categoryId = parseInt(categoryId);
    
    if (assigneeIds !== undefined) {
      dataToUpdate.assignees = {
        set: assigneeIds.map((id: number) => ({ id })),
      };
    }

    const task = await prisma.task.update({
      where: { id: taskId },
      data: dataToUpdate,
      include: {
        category: true,
        assignees: true,
      },
    });
    res.json(task);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "タスクの更新に失敗しました。" });
  }
});

// 10. タスクの削除
app.delete("/api/tasks/:taskId", async (req, res) => {
  const taskId = parseInt(req.params.taskId);
  try {
    await prisma.task.delete({
      where: { id: taskId },
    });
    res.json({ message: "タスクを削除しました。" });
  } catch (error) {
    res.status(500).json({ error: "タスクの削除に失敗しました。" });
  }
});

// デバッグ用および下位互換用のトップ画面（EJS）
app.get("/ejs", async (req, res) => {
  const users = await prisma.user.findMany();
  res.render("index", { users });
});

// トップ画面は React のインデックスファイルを返却
app.get("/", (req, res) => {
  res.sendFile(path.resolve(__dirname, "frontend/dist/index.html"));
});

// 旧ユーザー作成API（EJSフォーム用）
app.post("/users", async (req, res) => {
  const name = req.body.name;
  if (name) {
    await prisma.user.create({ data: { name } });
  }
  res.redirect("/");
});

// フロントエンド静的ファイルの配信用 (ビルド後のReactファイルを配信)
app.use(express.static(path.resolve(__dirname, "frontend/dist")));
app.get("/{*any}", (req, res, next) => {
  // APIルートは除外
  if (req.path.startsWith("/api") || req.path === "/") {
    return next();
  }
  res.sendFile(path.resolve(__dirname, "frontend/dist/index.html"));
});

app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
