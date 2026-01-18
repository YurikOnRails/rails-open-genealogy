# 🛠️ Tech Stack and Gems — Roots.db

> Инструменты разработки

---

## 1. Core Stack

| Компонент | Технология | Версия | Зачем |
|-----------|------------|--------|-------|
| **Runtime** | Ruby | 3.3+ | Последняя стабильная |
| **Framework** | Rails | 8.0+ | Full-stack, Hotwire |
| **Database** | SQLite | 3.45+ | Простота, портативность |
| **JS Runtime** | Node.js | 20+ | Для сборки ассетов |

---

## 2. Frontend Stack

| Компонент | Технология | Описание |
|-----------|------------|----------|
| **CSS** | Tailwind CSS 4 | Utility-first стили |
| **JS Framework** | Stimulus | Minimal JS controllers |
| **SPA-like UX** | Turbo | Frames + Streams |
| **Icons** | Heroicons | SVG иконки |
| **Graph** | Cytoscape.js | Визуализация дерева |
| **Layout** | Dagre | Иерархический layout |

---

## 3. Gemfile

```ruby
source "https://rubygems.org"

ruby "3.3.0"

# Core
gem "rails", "~> 8.0"
gem "sqlite3", ">= 2.1"
gem "puma", ">= 5.0"

# Assets
gem "propshaft"
gem "tailwindcss-rails"
gem "importmap-rails"

# Hotwire
gem "turbo-rails"
gem "stimulus-rails"

# Auth (built-in Rails 8)
gem "bcrypt", "~> 3.1.7"

# Background Jobs
gem "solid_queue"
gem "mission_control-jobs"

# File uploads
gem "image_processing", "~> 1.2"

# GEDCOM parsing
gem "gedcom", github: "rbur004/gedcom"

# Export
gem "sqlite3", ">= 2.1"  # для создания export файлов
gem "rubyzip"            # для архивации

group :development, :test do
  gem "debug"
  gem "brakeman"
  gem "rubocop-rails-omakase"
end

group :development do
  gem "web-console"
  gem "hotwire-livereload"
end

group :test do
  gem "capybara"
  gem "selenium-webdriver"
end
```

---

## 4. JavaScript Dependencies

```json
// package.json или importmap
{
  "dependencies": {
    "cytoscape": "^3.28.0",
    "cytoscape-dagre": "^2.5.0",
    "dagre": "^0.8.5"
  }
}
```

### Importmap вариант

```ruby
# config/importmap.rb
pin "application"
pin "@hotwired/turbo-rails", to: "turbo.min.js"
pin "@hotwired/stimulus", to: "stimulus.min.js"
pin "@hotwired/stimulus-loading", to: "stimulus-loading.js"
pin_all_from "app/javascript/controllers", under: "controllers"

# Cytoscape
pin "cytoscape", to: "https://cdn.jsdelivr.net/npm/cytoscape@3.28.0/dist/cytoscape.esm.min.js"
pin "dagre", to: "https://cdn.jsdelivr.net/npm/dagre@0.8.5/dist/dagre.min.js"
pin "cytoscape-dagre", to: "https://cdn.jsdelivr.net/npm/cytoscape-dagre@2.5.0/cytoscape-dagre.js"
```

---

## 5. Rails 8 Features Used

| Feature | Применение |
|---------|------------|
| **Native Auth** | `rails g authentication` |
| **Solid Queue** | Background jobs (export, import) |
| **Solid Cache** | Кэширование (опционально) |
| **Turbo 8 Morphing** | Плавные обновления DOM |
| **Action Cable** | Real-time updates (v2) |

---

## 6. Deployment

| Компонент | Технология |
|-----------|------------|
| **Containerization** | Docker |
| **Deployment** | Kamal 2 |
| **Server** | VPS (4 CPU / 8 GB) |
| **Backup** | Litestream → S3 |
| **SSL** | Let's Encrypt (через Kamal) |

### Kamal конфигурация

```yaml
# config/deploy.yml
service: roots-db
image: your-registry/roots-db

servers:
  web:
    hosts:
      - your-server-ip
    options:
      network: "private"

proxy:
  ssl: true
  host: roots.app

volumes:
  - "roots_storage:/rails/storage"

env:
  secret:
    - RAILS_MASTER_KEY
```

---

## 7. Development Setup

```bash
# 1. Clone
git clone https://github.com/you/roots-db
cd roots-db

# 2. Install
bundle install

# 3. Setup database
bin/rails db:setup

# 4. Run
bin/dev
```

---

## 8. Directory Structure

```
roots-db/
├── app/
│   ├── controllers/
│   ├── models/
│   ├── views/
│   └── javascript/
│       └── controllers/
│           ├── application.js
│           └── cytoscape_controller.js  # ← Main graph controller
├── config/
├── db/
├── docs/                    # ← Эта документация
└── storage/
    └── production.sqlite3   # ← Данные пользователей
```
