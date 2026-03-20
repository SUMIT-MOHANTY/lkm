/**
 * Bulletproof Todo Application
 * Handles fetch, add, edit, complete, delete operations with comprehensive error handling
 * @version 1.0.0
 */

class TodoApp {
    constructor() {
        this.todos = [];
        this.isLoading = false;
        this.apiBase = '/api';
        this.maxRetries = 3;
        this.retryDelay = 1000;
        this.init();
    }

    /**
     * Initialize the application
     */
    init() {
        this.bindEvents();
        this.loadTodos();
    }

    /**
     * Bind all event listeners with cleanup capability
     */
    bindEvents() {
        // Use event delegation to prevent memory leaks
        const todoContainer = document.getElementById('todo-container');
        if (!todoContainer) {
            console.error('Todo container not found');
            return;
        }

        // Input handlers
        const addBtn = document.getElementById('add-btn');
        const newTodo = document.getElementById('new-todo');

        if (addBtn) {
            addBtn.addEventListener('click', this.handleAdd.bind(this));
        }
        if (newTodo) {
            newTodo.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.handleAdd(e);
            });
        }

        // Event delegation for dynamic elements
        todoContainer.addEventListener('click', this.handleContainerClick.bind(this));
        todoContainer.addEventListener('change', this.handleContainerChange.bind(this));
    }

    /**
     * Handle click events in todo container
     */
    handleContainerClick(e) {
        const target = e.target;

        if (target.classList.contains('edit-btn')) {
            e.preventDefault();
            this.handleEdit(target.dataset.id);
        } else if (target.classList.contains('delete-btn')) {
            e.preventDefault();
            this.handleDelete(target.dataset.id);
        } else if (target.classList.contains('save-btn')) {
            e.preventDefault();
            this.handleSaveEdit(target.dataset.id);
        } else if (target.classList.contains('cancel-btn')) {
            e.preventDefault();
            this.cancelEdit(target.dataset.id);
        }
    }

    /**
     * Handle change events in todo container
     */
    handleContainerChange(e) {
        if (e.target.classList.contains('todo-checkbox')) {
            this.handleComplete(e.target.dataset.id, e.target.checked);
        }
    }

    /**
     * Sanitize user input to prevent XSS
     */
    sanitizeInput(input) {
        const div = document.createElement('div');
        div.textContent = input;
        return div.innerHTML;
    }

    /**
     * API wrapper with retry mechanism
     */
    async apiCall(url, options = {}) {
        let lastError;

        for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
            try {
                const response = await fetch(url, {
                    ...options,
                    headers: {
                        'Content-Type': 'application/json',
                        ...options.headers
                    }
                });

                if (!response.ok) {
                    const errorText = await response.text();
                    throw new Error(`HTTP ${response.status}: ${errorText}`);
                }

                const data = await response.json();
                return data;
            } catch (error) {
                lastError = error;

                if (attempt === this.maxRetries) {
                    throw error;
                }

                await this.delay(this.retryDelay * attempt);
            }
        }

        throw lastError;
    }

    /**
     * Delay utility for retries
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Show loading state
     */
    setLoading(isLoading) {
        this.isLoading = isLoading;
        const loadingEl = document.getElementById('loading');
        const addBtn = document.getElementById('add-btn');

        if (loadingEl) {
            loadingEl.style.display = isLoading ? 'block' : 'none';
        }
        if (addBtn) {
            addBtn.disabled = isLoading;
        }
    }

    /**
     * Show user-friendly error messages
     */
    showError(message) {
        const errorEl = document.getElementById('error-message');
        if (errorEl) {
            errorEl.textContent = message;
            errorEl.style.display = 'block';
            setTimeout(() => {
                errorEl.style.display = 'none';
            }, 5000);
        }
        console.error('[TodoApp Error]:', message);
    }

    /**
     * Load todos from API
     */
    async loadTodos() {
        try {
            this.setLoading(true);
            const data = await this.apiCall(`${this.apiBase}/todos`);

            if (!Array.isArray(data)) {
                throw new Error('Invalid response format - expected array');
            }

            this.todos = data;
            this.renderTodos();
        } catch (error) {
            this.showError(`Failed to load todos: ${error.message}`);
            this.todos = []; // Fallback to empty array
            this.renderTodos();
        } finally {
            this.setLoading(false);
        }
    }

    /**
     * Add new todo
     */
    async handleAdd(e) {
        e.preventDefault();

        const input = document.getElementById('new-todo');
        const text = input?.value?.trim();

        if (!text) {
            this.showError('Todo text cannot be empty');
            return;
        }

        if (text.length > 200) {
            this.showError('Todo text too long (max 200 characters)');
            return;
        }

        const sanitizedText = this.sanitizeInput(text);

        try {
            this.setLoading(true);

            const newTodo = await this.apiCall(`${this.apiBase}/todos`, {
                method: 'POST',
                body: JSON.stringify({ text: sanitizedText, completed: false })
            });

            if (!newTodo || !newTodo.id) {
                throw new Error('Invalid response from server');
            }

            this.todos.push(newTodo);
            input.value = '';
            this.renderTodos();
        } catch (error) {
            this.showError(`Failed to add todo: ${error.message}`);
        } finally {
            this.setLoading(false);
        }
    }

    /**
     * Handle edit mode toggle
     */
    handleEdit(id) {
        const todoLi = document.getElementById(`todo-${id}`);
        if (!todoLi) return;

        const textEl = todoLi.querySelector('.todo-text');
        const currentText = this.getTodoText(id);

        if (!currentText) {
            this.showError('Todo not found');
            return;
        }

        textEl.innerHTML = `
            <input type="text" class="edit-input" value="${this.sanitizeInput(currentText)}"
                   maxlength="200" data-id="${id}">
            <button class="save-btn" data-id="${id}">Save</button>
            <button class="cancel-btn" data-id="${id}">Cancel</button>
        `;

        const editInput = textEl.querySelector('.edit-input');
        if (editInput) {
            editInput.focus();
            editInput.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') this.handleSaveEdit(id);
                if (e.key === 'Escape') this.cancelEdit(id);
            });
        }
    }

    /**
     * Save edited todo
     */
    async handleSaveEdit(id) {
        const input = document.querySelector(`.edit-input[data-id="${id}"]`);
        if (!input) return;

        const newText = input.value.trim();

        if (!newText) {
            this.showError('Todo text cannot be empty');
            return;
        }

        if (newText.length > 200) {
            this.showError('Todo text too long (max 200 characters)');
            return;
        }

        const sanitizedText = this.sanitizeInput(newText);

        try {
            this.setLoading(true);

            const updatedTodo = await this.apiCall(`${this.apiBase}/todos/${id}`, {
                method: 'PUT',
                body: JSON.stringify({ text: sanitizedText })
            });

            const index = this.todos.findIndex(t => t.id == id);
            if (index !== -1) {
                this.todos[index] = updatedTodo;
                this.renderTodos();
            }
        } catch (error) {
            this.showError(`Failed to update todo: ${error.message}`);
            this.cancelEdit(id); // Revert on error
        } finally {
            this.setLoading(false);
        }
    }

    /**
     * Cancel edit mode
     */
    cancelEdit(id) {
        this.renderTodos(); // Re-render to reset edit mode
    }

    /**
     * Handle complete/uncomplete todo
     */
    async handleComplete(id, completed) {
        try {
            const updatedTodo = await this.apiCall(`${this.apiBase}/todos/${id}`, {
                method: 'PUT',
                body: JSON.stringify({ completed })
            });

            const index = this.todos.findIndex(t => t.id == id);
            if (index !== -1) {
                this.todos[index] = updatedTodo;
                this.renderTodos();
            }
        } catch (error) {
            this.showError(`Failed to update todo: ${error.message}`);
            // Revert checkbox state on error
            const checkbox = document.querySelector(`input[data-id="${id}"]`);
            if (checkbox) {
                checkbox.checked = !completed;
            }
        }
    }

    /**
     * Handle delete todo
     */
    async handleDelete(id) {
        if (!confirm('Are you sure you want to delete this todo?')) {
            return;
        }

        try {
            this.setLoading(true);

            await this.apiCall(`${this.apiBase}/todos/${id}`, {
                method: 'DELETE'
            });

            this.todos = this.todos.filter(t => t.id != id);
            this.renderTodos();
        } catch (error) {
            this.showError(`Failed to delete todo: ${error.message}`);
        } finally {
            this.setLoading(false);
        }
    }

    /**
     * Get todo text by ID
     */
    getTodoText(id) {
        const todo = this.todos.find(t => t.id == id);
        return todo ? todo.text : '';
    }

    /**
     * Render todos to DOM
     */
    renderTodos() {
        const container = document.getElementById('todo-container');
        if (!container) return;

        if (this.todos.length === 0) {
            container.innerHTML = `
                <p class="empty-message" style="text-align: center; color: #666; padding: 20px;">
                    ${this.isLoading ? 'Loading...' : 'No todos yet. Add one above!'}
                </p>
            `;
            return;
        }

        container.innerHTML = this.todos.map(todo => `
            <li id="todo-${todo.id}" class="todo-item ${todo.completed ? 'completed' : ''}">
                <label>
                    <input type="checkbox" class="todo-checkbox" data-id="${todo.id}"
                           ${todo.completed ? 'checked' : ''}>
                    <span class="todo-text">${this.sanitizeInput(todo.text)}</span>
                </label>
                <div class="todo-actions">
                    <button class="edit-btn" data-id="${todo.id}">Edit</button>
                    <button class="delete-btn" data-id="${todo.id}">Delete</button>
                </div>
            </li>
        `).join('');
    }
}

// Initialize app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => new TodoApp());
} else {
    new TodoApp();
}

// Export for testing if needed
if (typeof module !== 'undefined' && module.exports) {
    module.exports = TodoApp;
}
