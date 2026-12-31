import { apiGet, apiPost, apiPatch, apiDelete } from './api.js';

export const store = {
  user: null,
  categories: [],
  projects: [],
  tasks: [],
  ready: false,

  async bootstrap() {
    try {
      const data = await apiGet('/api/bootstrap');
      this.user = data.user;
      this.categories = data.categories;
      this.projects = data.projects;
      this.tasks = data.tasks;
      this.ready = true;
      return true;
    } catch (err) {
      if (err.status === 401) {
        this.clear();
        return false;
      }
      throw err;
    }
  },

  clear() {
    this.user = null;
    this.categories = [];
    this.projects = [];
    this.tasks = [];
    this.ready = false;
  },

  async refresh() {
    const data = await apiGet('/api/bootstrap');
    this.user = data.user;
    this.categories = data.categories;
    this.projects = data.projects;
    this.tasks = data.tasks;
  },

  // ── Tareas ──
  async createTask(payload) {
    await apiPost('/api/tasks', payload);
    await this.refresh();
  },
  async updateTask(id, payload) {
    await apiPatch(`/api/tasks/${id}`, payload);
    await this.refresh();
  },
  async deleteTask(id) {
    await apiDelete(`/api/tasks/${id}`);
    await this.refresh();
  },
  async toggleTask(task) {
    // Actualización optimista para respuesta inmediata
    const completed = !task.completed;
    const target = this.tasks.find((t) => t.id === task.id);
    if (target) target.completed = completed ? 1 : 0;
    try {
      await apiPatch(`/api/tasks/${task.id}`, { completed });
      await this.refresh();
    } catch (err) {
      await this.refresh();
      throw err;
    }
  },

  // ── Categorías ──
  async createCategory(payload) {
    await apiPost('/api/categories', payload);
    await this.refresh();
  },
  async updateCategory(id, payload) {
    await apiPatch(`/api/categories/${id}`, payload);
    await this.refresh();
  },
  async deleteCategory(id) {
    await apiDelete(`/api/categories/${id}`);
    await this.refresh();
  },

  // ── Proyectos ──
  async createProject(payload) {
    await apiPost('/api/projects', payload);
    await this.refresh();
  },
  async updateProject(id, payload) {
    await apiPatch(`/api/projects/${id}`, payload);
    await this.refresh();
  },
  async deleteProject(id) {
    await apiDelete(`/api/projects/${id}`);
    await this.refresh();
  }
};
