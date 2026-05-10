'use strict';

const STORAGE_KEY = 'claude-todo-app';
const THEME_KEY = 'claude-todo-theme';

class TodoApp {
  constructor() {
    this.todos = [];
    this.filter = 'all';
    this.nextId = 1;

    this.input = document.getElementById('newTodoInput');
    this.list = document.getElementById('todoList');
    this.countEl = document.getElementById('count');
    this.clearBtn = document.getElementById('clearBtn');
    this.themeToggle = document.getElementById('themeToggle');
    this.themeIcon = document.getElementById('themeIcon');
    this.filterBtns = document.querySelectorAll('.filter-btn');
    this.listCard = document.getElementById('listCard');
    this.footer = document.getElementById('footer');

    this.load();
    this.bindEvents();
    this.applyTheme(localStorage.getItem(THEME_KEY) || 'light');
    this.render();
  }

  // ---- Data ----

  load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (data && Array.isArray(data.todos)) {
        this.todos = data.todos;
        this.nextId = data.nextId || (this.todos.length ? Math.max(...this.todos.map(t => t.id)) + 1 : 1);
      }
    } catch {
      this.todos = [];
    }
  }

  save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      todos: this.todos,
      nextId: this.nextId,
    }));
  }

  addTodo(text) {
    text = text.trim();
    if (!text) return;
    this.todos.unshift({ id: this.nextId++, text, completed: false });
    this.save();
    this.render();
  }

  toggleTodo(id) {
    const todo = this.todos.find(t => t.id === id);
    if (todo) {
      todo.completed = !todo.completed;
      this.save();
      this.render();
    }
  }

  deleteTodo(id) {
    const item = this.list.querySelector(`[data-id="${id}"]`);
    if (item) {
      item.classList.add('removing');
      item.addEventListener('animationend', () => {
        this.todos = this.todos.filter(t => t.id !== id);
        this.save();
        this.render();
      }, { once: true });
    }
  }

  editTodo(id, text) {
    text = text.trim();
    if (!text) {
      this.deleteTodo(id);
      return;
    }
    const todo = this.todos.find(t => t.id === id);
    if (todo) {
      todo.text = text;
      this.save();
      this.render();
    }
  }

  clearCompleted() {
    const completedItems = this.list.querySelectorAll('.todo-item.completed');
    if (!completedItems.length) {
      // Completed items may not be visible due to active filter
      this.todos = this.todos.filter(t => !t.completed);
      this.save();
      this.render();
      return;
    }

    let remaining = completedItems.length;
    completedItems.forEach(item => {
      item.classList.add('removing');
      item.addEventListener('animationend', () => {
        remaining--;
        if (remaining === 0) {
          this.todos = this.todos.filter(t => !t.completed);
          this.save();
          this.render();
        }
      }, { once: true });
    });
  }

  // ---- Filtering ----

  filteredTodos() {
    if (this.filter === 'active') return this.todos.filter(t => !t.completed);
    if (this.filter === 'completed') return this.todos.filter(t => t.completed);
    return this.todos;
  }

  setFilter(filter) {
    this.filter = filter;
    this.filterBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === filter);
    });
    this.render();
  }

  // ---- Rendering ----

  render() {
    const visible = this.filteredTodos();
    const activeCount = this.todos.filter(t => !t.completed).length;
    const hasCompleted = this.todos.some(t => t.completed);
    const hasAny = this.todos.length > 0;

    // Footer visibility
    this.footer.style.display = hasAny ? 'flex' : 'none';

    // Count
    this.countEl.textContent = `${activeCount} 件未完了`;

    // Clear button
    this.clearBtn.style.visibility = hasCompleted ? 'visible' : 'hidden';

    // List
    if (visible.length === 0) {
      this.list.innerHTML = this.emptyStateHTML();
      return;
    }

    this.list.innerHTML = visible.map(todo => this.todoHTML(todo)).join('');
  }

  todoHTML(todo) {
    const escapedText = this.escapeHTML(todo.text);
    return `
      <li class="todo-item${todo.completed ? ' completed' : ''}" data-id="${todo.id}">
        <input
          type="checkbox"
          class="todo-checkbox"
          aria-label="完了にする"
          ${todo.completed ? 'checked' : ''}
        />
        <span class="todo-text" title="ダブルクリックで編集">${escapedText}</span>
        <button class="delete-btn" aria-label="削除">✕</button>
      </li>
    `;
  }

  emptyStateHTML() {
    const messages = {
      all: { emoji: '✨', text: 'タスクがありません' },
      active: { emoji: '🎉', text: '未完了のタスクはありません' },
      completed: { emoji: '📝', text: '完了済みのタスクはありません' },
    };
    const { emoji, text } = messages[this.filter];
    return `
      <li class="empty-state">
        <span class="emoji">${emoji}</span>
        <p>${text}</p>
      </li>
    `;
  }

  escapeHTML(str) {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ---- Inline Edit ----

  startEdit(item, id) {
    const textEl = item.querySelector('.todo-text');
    const todo = this.todos.find(t => t.id === id);
    if (!todo || todo.completed) return;

    const original = todo.text;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'todo-edit-input';
    input.value = original;
    input.maxLength = 200;

    textEl.replaceWith(input);
    input.focus();
    input.select();

    const commit = () => {
      const newText = input.value.trim();
      if (newText === original) {
        this.render();
      } else if (newText === '') {
        this.deleteTodo(id);
      } else {
        this.editTodo(id, newText);
      }
    };

    input.addEventListener('blur', commit, { once: true });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        input.blur();
      }
      if (e.key === 'Escape') {
        input.value = original;
        input.blur();
      }
    });
  }

  // ---- Events ----

  bindEvents() {
    // Add todo
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        this.addTodo(this.input.value);
        this.input.value = '';
      }
    });

    // List event delegation
    this.list.addEventListener('change', (e) => {
      if (e.target.classList.contains('todo-checkbox')) {
        const id = +e.target.closest('.todo-item').dataset.id;
        this.toggleTodo(id);
      }
    });

    this.list.addEventListener('click', (e) => {
      const item = e.target.closest('.todo-item');
      if (!item) return;
      const id = +item.dataset.id;

      if (e.target.classList.contains('delete-btn')) {
        this.deleteTodo(id);
      }
    });

    this.list.addEventListener('dblclick', (e) => {
      const item = e.target.closest('.todo-item');
      if (!item || !e.target.classList.contains('todo-text')) return;
      const id = +item.dataset.id;
      this.startEdit(item, id);
    });

    // Filters
    this.filterBtns.forEach(btn => {
      btn.addEventListener('click', () => this.setFilter(btn.dataset.filter));
    });

    // Clear completed
    this.clearBtn.addEventListener('click', () => this.clearCompleted());

    // Theme
    this.themeToggle.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      const next = current === 'light' ? 'dark' : 'light';
      this.applyTheme(next);
    });
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    this.themeIcon.textContent = theme === 'light' ? '🌙' : '☀️';
    localStorage.setItem(THEME_KEY, theme);
  }
}

document.addEventListener('DOMContentLoaded', () => new TodoApp());
