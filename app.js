// ============================================================
// localStorage によるデータ管理
//
// なぜ localStorage を使うか：
//   サーバーやDBなしでブラウザ内にデータを永続保存できるにゃ。
//   ページをリロードしても消えないのが特徴にゃ。
//   JSON.stringify/parse でオブジェクトを文字列に変換して保存するにゃ。
// ============================================================
const STORAGE_KEY = "todos_v2";

function loadTodos() {
  const raw = localStorage.getItem(STORAGE_KEY);
  // JSON.parse でJSON文字列をJavaScriptオブジェクトに戻すにゃ
  // データがなければ空配列を返すにゃ
  return raw ? JSON.parse(raw) : [];
}

function saveTodos() {
  // JSON.stringify でJavaScriptオブジェクトをJSON文字列に変換して保存にゃ
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// ============================================================
// アプリの状態（State）
// ============================================================
let todos = loadTodos(); // 起動時にlocalStorageから読み込むにゃ
let currentFilter = "all"; // "all" | "active" | "completed"

// ============================================================
// DOM 要素の取得
// ============================================================
const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const list = document.getElementById("todo-list");
const footerInfo = document.getElementById("footer-info");

// ============================================================
// 日時のフォーマット
//
// なぜ toLocaleString を使うか：
//   Dateオブジェクトをユーザーの地域設定に合わせた文字列に変換できるにゃ。
//   "ja-JP" を指定すると日本語形式（YYYY/MM/DD HH:MM）で表示されるにゃ。
// ============================================================
function formatDate(isoString) {
  return new Date(isoString).toLocaleString("ja-JP", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ============================================================
// XSS 対策：HTML エスケープ
//
// なぜ必要か：
//   ユーザーが入力した文字列をそのまま innerHTML に渡すと、
//   "<script>alert('hack')</script>" のような文字列が
//   実際にスクリプトとして実行されてしまうにゃ（XSS攻撃）。
//   エスケープすることで文字列として表示するにゃ。
// ============================================================
function escapeHtml(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// ============================================================
// 画面の描画（Render）
//
// なぜ毎回全部描き直すか：
//   差分更新は実装が複雑になるにゃ。
//   Todoアプリ程度のデータ量では全再描画でも問題ないにゃ。
//   シンプルさを優先した設計にゃ。
// ============================================================
function render() {
  const filtered = todos.filter((todo) => {
    if (currentFilter === "active") return !todo.completed;
    if (currentFilter === "completed") return todo.completed;
    return true;
  });

  if (filtered.length === 0) {
    list.innerHTML = `<li class="status-message">タスクがありませんにゃ 🐱</li>`;
  } else {
    list.innerHTML = filtered
      .map(
        (todo) => `
        <li class="todo-item ${todo.completed ? "completed" : ""}" data-id="${todo.id}">
          <div class="todo-checkbox" data-action="toggle">
            ${todo.completed ? "✓" : ""}
          </div>
          <div class="todo-body">
            <span class="todo-title">${escapeHtml(todo.title)}</span>
            <span class="todo-date">登録: ${formatDate(todo.created_at)}</span>
          </div>
          <button class="delete-btn" data-action="delete" title="削除">✕</button>
        </li>
      `
      )
      .join("");
  }

  const activeCount = todos.filter((t) => !t.completed).length;
  footerInfo.textContent =
    todos.length > 0 ? `未完了: ${activeCount} / 全体: ${todos.length}` : "";
}

// ============================================================
// データ操作（CRUD）
//
// Supabase版との違い：
//   DB通信がないため async/await が不要になるにゃ。
//   操作のたびに saveTodos() でlocalStorageを更新するにゃ。
// ============================================================

// [Create] 新しい todo を追加するにゃ
function addTodo(title) {
  const todo = {
    // crypto.randomUUID() でブラウザ標準のUUID生成にゃ
    // DBのauto incrementの代わりにフロントエンドで一意なIDを作るにゃ
    id: crypto.randomUUID(),
    title: title.trim(),
    completed: false,
    // new Date().toISOString() で ISO 8601形式（国際標準）の日時文字列にゃ
    // 例: "2026-03-02T10:30:00.000Z"
    // 文字列として保存することでlocalStorageに安全に格納できるにゃ
    created_at: new Date().toISOString(),
  };

  todos.push(todo);
  saveTodos();
  render();
}

// [Update] 完了状態をトグルするにゃ
function toggleTodo(id) {
  const todo = todos.find((t) => t.id === id);
  if (!todo) return;

  todo.completed = !todo.completed;
  saveTodos();
  render();
}

// [Delete] todo を削除するにゃ
function deleteTodo(id) {
  todos = todos.filter((t) => t.id !== id);
  saveTodos();
  render();
}

// ============================================================
// イベントリスナーの設定
// ============================================================

// フォーム送信（追加）にゃ
form.addEventListener("submit", (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) return;
  input.value = "";
  addTodo(title);
});

// リストのクリック（トグル・削除）
// なぜイベント委譲（Event Delegation）を使うか：
//   各 todo に個別にリスナーを付けると、
//   追加・削除のたびにリスナーの付け外しが必要になるにゃ。
//   親要素（ul）で一括してクリックを受け取り、
//   data-action 属性で操作を判別する方が効率的にゃ。
list.addEventListener("click", (e) => {
  const action = e.target.closest("[data-action]")?.dataset.action;
  const id = e.target.closest("[data-id]")?.dataset.id;
  if (!action || !id) return;

  if (action === "toggle") toggleTodo(id);
  if (action === "delete") deleteTodo(id);
});

// フィルターボタンのクリックにゃ
document.querySelectorAll(".filter-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    document.querySelectorAll(".filter-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    render();
  });
});

// ============================================================
// 初期化：ページ読み込み時に描画するにゃ
// ============================================================
render();
