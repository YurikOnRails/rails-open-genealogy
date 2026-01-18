# 🗺️ Routes and Pages — Roots.db

> Карта приложения

---

## 1. Структура URL

```
/                           # Landing page (публичная)
├── /login                  # Вход
├── /signup                 # Регистрация
├── /password/reset         # Сброс пароля
│
├── /tree                   # Dashboard (список деревьев)
│   ├── /tree/new           # Создать новое дерево
│   └── /tree/:id           # Просмотр дерева (Canvas)
│       ├── /tree/:id/edit  # Настройки дерева
│       ├── /tree/:id/people/:person_id  # Детали персоны (Turbo Frame)
│       ├── /tree/:id/export     # Экспорт
│       └── /tree/:id/import     # Импорт GEDCOM
│
├── /settings              # Настройки аккаунта
│   ├── /settings/profile
│   └── /settings/billing
│
└── /t/:slug               # Публичный просмотр дерева
```

---

## 2. Routes (config/routes.rb)

```ruby
Rails.application.routes.draw do
  # Landing
  root "pages#home"
  
  # Authentication (Rails 8)
  resource :session
  resources :passwords, param: :token
  resource :registration, only: [:new, :create]
  
  # Main app
  resources :trees do
    resources :people do
      member do
        post :add_parent
        post :add_child
        post :add_spouse
      end
    end
    
    resources :relationships, only: [:create, :destroy]
    
    resource :export, only: [:show, :create]
    resource :import, only: [:new, :create]
  end
  
  # Settings
  namespace :settings do
    resource :profile, only: [:show, :update]
    resource :billing, only: [:show]
  end
  
  # Public tree view
  get "t/:slug", to: "public_trees#show", as: :public_tree
end
```

---

## 3. Контроллеры

| Controller | Actions | Описание |
|------------|---------|----------|
| `PagesController` | home | Landing page |
| `SessionsController` | new, create, destroy | Вход/выход |
| `RegistrationsController` | new, create | Регистрация |
| `TreesController` | index, show, new, create, edit, update, destroy | CRUD деревьев |
| `PeopleController` | show, new, create, edit, update, destroy | CRUD персон |
| `RelationshipsController` | create, destroy | Связи |
| `ExportsController` | show, create | Экспорт SQLite |
| `ImportsController` | new, create | Импорт GEDCOM |
| `PublicTreesController` | show | Публичный просмотр |

---

## 4. Wireframes

### Landing Page (/)

```
┌─────────────────────────────────────────────────────┐
│  🌳 Roots.db           [Войти] [Попробовать]        │
├─────────────────────────────────────────────────────┤
│                                                     │
│     История вашей семьи в одном файле              │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │         [Demo дерева - Cytoscape]            │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│     [Начать бесплатно]                             │
│                                                     │
│  ✓ Ваши данные — ваши    ✓ Open Source            │
│  ✓ Экспорт в любой момент  ✓ SQLite внутри        │
└─────────────────────────────────────────────────────┘
```

### Dashboard (/tree)

```
┌─────────────────────────────────────────────────────┐
│  🌳 Roots.db    [Поиск...]    [👤 Профиль ▼]       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  Мои деревья                     [+ Создать]       │
│                                                     │
│  ┌──────────────────┐  ┌──────────────────┐        │
│  │ 🌳 Семья Петровых│  │ 🌳 Семья жены    │        │
│  │ 45 персон        │  │ 12 персон        │        │
│  │ Обновлено вчера  │  │ Обновлено неделю │        │
│  └──────────────────┘  └──────────────────┘        │
│                                                     │
│  ┌──────────────────┐                              │
│  │ + Импорт GEDCOM  │                              │
│  └──────────────────┘                              │
└─────────────────────────────────────────────────────┘
```

### Canvas (/tree/:id) — Главный экран

```
┌─────────────────────────────────────────────────────┐
│  ← Назад   Семья Петровых   [Экспорт] [⚙️]          │
├───────────────────────────────────┬─────────────────┤
│                                   │                 │
│      ┌─────┐                      │  Иван Петров    │
│      │ 👴  │                      │                 │
│      │ Дед │                      │  👨 Мужчина     │
│      └──┬──┘                      │  📅 1945-2010   │
│         │                         │  📍 Москва      │
│    ┌────┴────┐                    │                 │
│    │         │                    │  [Биография]    │
│  ┌─┴─┐     ┌─┴─┐                  │                 │
│  │Папа│    │Тётя│                 │  + Добавить     │
│  └─┬─┘     └───┘                  │    родителя     │
│    │                              │  + Добавить     │
│  ┌─┴─┐                            │    ребёнка      │
│  │ Я │ ← selected                 │                 │
│  └───┘                            │  [Редактировать]│
│                                   │  [Удалить]      │
│  [+] [−] [Fit] [MiniMap]         │                 │
└───────────────────────────────────┴─────────────────┘
          Canvas                      Sidebar (Frame)
```

---

## 5. Turbo Frames & Streams

### Sidebar как Turbo Frame

```erb
<!-- app/views/trees/show.html.erb -->
<div class="tree-layout">
  <div class="canvas" data-controller="cytoscape">
    <!-- Cytoscape canvas здесь -->
  </div>
  
  <turbo-frame id="sidebar" src="" target="_top">
    <!-- Загружается при клике на персону -->
  </turbo-frame>
</div>
```

```erb
<!-- app/views/people/show.html.erb -->
<turbo-frame id="sidebar">
  <div class="sidebar">
    <h2><%= @person.full_name %></h2>
    <!-- Детали персоны -->
  </div>
</turbo-frame>
```

### Turbo Stream для обновления графа

```erb
<!-- app/views/people/create.turbo_stream.erb -->
<turbo-stream action="append" target="graph-data">
  <template>
    <div data-node="<%= @person.to_cytoscape_json.to_json %>">
    </div>
  </template>
</turbo-stream>

<turbo-stream action="update" target="sidebar">
  <template>
    <%= render @person %>
  </template>
</turbo-stream>
```

---

## 6. Responsive: Mobile vs Desktop

| Breakpoint | Поведение |
|------------|-----------|
| Desktop (>1024px) | Canvas + Sidebar справа |
| Tablet (768-1024px) | Canvas + Sidebar overlay |
| Mobile (<768px) | List view вместо canvas |
