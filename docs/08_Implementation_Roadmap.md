# 🗺️ Roadmap: Rails 8 Genealogy SaaS

> **Стек**: Rails 8 + Hotwire + Tailwind CSS + Cytoscape.js + Dagre + PostgreSQL + Kamal 2

---

## 📋 Обзор фаз

| Фаза | Название | Срок |
|------|----------|------|
| 0 | Инициализация проекта | 1 день |
| 1 | Аутентификация + OAuth | 2-3 дня |
| 2 | Ядро: Trees + People + Unions | 3-4 дня |
| 3 | Cytoscape.js + Dagre визуализация | 3-4 дня |
| 4 | SaaS биллинг | 2-3 дня |
| 5 | Деплой через Kamal 2 | 1-2 дня |

**Общий срок MVP**: ~2-3 недели

---

## Фаза 0: Инициализация проекта

### 0.1 Создание Rails приложения

```bash
# Rails 8 с PostgreSQL
rails new roots \
  --database=postgresql \
  --css=tailwind \
  --skip-jbuilder \
  --skip-action-mailbox \
  --skip-action-text

cd roots
```

### 0.2 Настройка Importmaps

```bash
# Cytoscape.js + Dagre через importmaps
bin/importmap pin cytoscape
bin/importmap pin cytoscape-dagre
bin/importmap pin dagre
```

**Проверка** `config/importmap.rb`:
```ruby
pin "application"
pin "@hotwired/turbo-rails", to: "turbo.min.js"
pin "@hotwired/stimulus", to: "stimulus.min.js"
pin "@hotwired/stimulus-loading", to: "stimulus-loading.js"

# Cytoscape
pin "cytoscape", to: "https://ga.jspm.io/npm:cytoscape@3.28.1/dist/cytoscape.esm.min.js"
pin "cytoscape-dagre", to: "https://ga.jspm.io/npm:cytoscape-dagre@2.5.0/cytoscape-dagre.js"
pin "dagre", to: "https://ga.jspm.io/npm:dagre@0.8.5/index.js"
```

### 0.3 Tailwind CSS (уже включён)

```bash
# Проверка
bin/rails tailwindcss:install

# Добавить в Procfile.dev
# web: bin/rails server
# css: bin/rails tailwindcss:watch
```

### 0.4 Структура директорий

```
app/
├── controllers/
│   ├── auth/           # Аутентификация
│   ├── trees/          # CRUD деревьев
│   └── api/            # JSON API для Cytoscape
├── javascript/
│   ├── controllers/    # Stimulus контроллеры
│   │   ├── tree_canvas_controller.js
│   │   ├── person_form_controller.js
│   │   └── ...
│   └── application.js
├── models/
├── views/
│   ├── layouts/
│   ├── trees/
│   ├── people/
│   └── components/     # ViewComponent или partials
└── ...
```

### 0.5 Базовые гемы

```ruby
# Gemfile
gem "bcrypt"                    # Пароли (Rails 8 auth)
gem "solid_queue"               # Background jobs
gem "mission_control-jobs"      # UI для очередей
gem "pagy"                      # Пагинация
gem "friendly_id"               # Слаги для URL

group :development, :test do
  gem "rspec-rails"
  gem "factory_bot_rails"
  gem "faker"
end
```

```bash
bundle install
bin/rails db:create
```

---

## Фаза 1: Аутентификация

### 1.1 Rails 8 Native Auth

```bash
bin/rails generate authentication
bin/rails db:migrate
```

Это создаст:
- `User` модель с `password_digest`
- `Session` модель
- `SessionsController`
- `concerns/authentication.rb`

### 1.2 Модификация User для OAuth

```bash
bin/rails generate migration AddOauthFieldsToUsers \
  avatar_url:string
  
bin/rails generate migration ChangePasswordDigestNullable
```

```ruby
# migration
change_column_null :users, :password_digest, true
```

### 1.3 Создание OauthIdentity

```bash
bin/rails generate model OauthIdentity \
  user:references \
  provider:string \
  uid:string \
  email:string \
  name:string \
  avatar_url:string \
  access_token:text \
  refresh_token:text \
  token_expires_at:datetime \
  raw_info:jsonb

bin/rails db:migrate
```

```ruby
# app/models/oauth_identity.rb
class OauthIdentity < ApplicationRecord
  belongs_to :user
  
  validates :provider, :uid, presence: true
  validates :uid, uniqueness: { scope: :provider }
  
  encrypts :access_token, :refresh_token
end
```

### 1.4 OmniAuth для Google

```ruby
# Gemfile
gem "omniauth"
gem "omniauth-google-oauth2"
gem "omniauth-rails_csrf_protection"
```

```ruby
# config/initializers/omniauth.rb
Rails.application.config.middleware.use OmniAuth::Builder do
  provider :google_oauth2,
    Rails.application.credentials.dig(:google, :client_id),
    Rails.application.credentials.dig(:google, :client_secret),
    {
      scope: "email,profile",
      prompt: "select_account"
    }
end
```

### 1.5 Telegram Login Widget

```ruby
# app/controllers/auth/telegram_controller.rb
class Auth::TelegramController < ApplicationController
  def callback
    auth_data = params.permit(:id, :first_name, :last_name, :username, :photo_url, :auth_date, :hash)
    
    if valid_telegram_auth?(auth_data)
      user = find_or_create_user_from_telegram(auth_data)
      start_new_session_for(user)
      redirect_to root_path
    else
      redirect_to login_path, alert: "Ошибка авторизации Telegram"
    end
  end
  
  private
  
  def valid_telegram_auth?(data)
    # Проверка hash по BOT_TOKEN
    check_string = data.except(:hash).sort.map { |k, v| "#{k}=#{v}" }.join("\n")
    secret = OpenSSL::Digest::SHA256.digest(ENV["TELEGRAM_BOT_TOKEN"])
    hmac = OpenSSL::HMAC.hexdigest("sha256", secret, check_string)
    hmac == data[:hash]
  end
end
```

### 1.6 UI: Страница входа

```erb
<%# app/views/sessions/new.html.erb %>
<div class="min-h-screen flex items-center justify-center bg-gray-50">
  <div class="max-w-md w-full space-y-8 p-8 bg-white rounded-xl shadow-lg">
    <h2 class="text-3xl font-bold text-center">Вход в Roots</h2>
    
    <%# Email/Password форма %>
    <%= form_with url: session_path, class: "space-y-6" do |f| %>
      <%= f.email_field :email_address, placeholder: "Email", class: "w-full px-4 py-3 border rounded-lg" %>
      <%= f.password_field :password, placeholder: "Пароль", class: "w-full px-4 py-3 border rounded-lg" %>
      <%= f.submit "Войти", class: "w-full bg-indigo-600 text-white py-3 rounded-lg hover:bg-indigo-700" %>
    <% end %>
    
    <div class="relative">
      <div class="absolute inset-0 flex items-center">
        <div class="w-full border-t border-gray-300"></div>
      </div>
      <div class="relative flex justify-center text-sm">
        <span class="px-2 bg-white text-gray-500">или</span>
      </div>
    </div>
    
    <%# OAuth кнопки %>
    <div class="space-y-3">
      <%= link_to "/auth/google_oauth2", method: :post, class: "flex items-center justify-center w-full py-3 border rounded-lg hover:bg-gray-50", data: { turbo: false } do %>
        <svg class="w-5 h-5 mr-3"><!-- Google icon --></svg>
        Войти через Google
      <% end %>
      
      <%# Telegram Widget %>
      <script async src="https://telegram.org/js/telegram-widget.js?22"
        data-telegram-login="YOUR_BOT_NAME"
        data-size="large"
        data-auth-url="<%= auth_telegram_callback_url %>"
        data-request-access="write">
      </script>
    </div>
  </div>
</div>
```

---

## Фаза 2: Ядро (Trees, People, Unions)

### 2.1 Миграции

```bash
# Trees
bin/rails generate model Tree \
  user:references \
  name:string \
  description:text \
  slug:string:uniq \
  is_public:boolean \
  root_person_id:bigint \
  deleted_at:datetime

# People  
bin/rails generate model Person \
  tree:references \
  birth_union_id:bigint \
  single_parent_id:bigint \
  parent_relationship:string \
  first_name:string \
  middle_name:string \
  last_name:string \
  maiden_name:string \
  gender:string \
  birth_date:date \
  birth_date_approx:boolean \
  birth_place:string \
  death_date:date \
  death_date_approx:boolean \
  death_place:string \
  is_living:boolean \
  bio:text \
  notes:text \
  avatar_color:string \
  deleted_at:datetime

# Unions
bin/rails generate model Union \
  tree:references \
  partner1_id:bigint \
  partner2_id:bigint \
  union_type:string \
  start_date:date \
  start_date_approx:boolean \
  end_date:date \
  deleted_at:datetime

bin/rails db:migrate
```

### 2.2 Модели с ассоциациями

```ruby
# app/models/tree.rb
class Tree < ApplicationRecord
  belongs_to :user
  belongs_to :root_person, class_name: "Person", optional: true
  
  has_many :people, dependent: :destroy
  has_many :unions, dependent: :destroy
  
  validates :name, presence: true
  
  # Soft delete
  scope :active, -> { where(deleted_at: nil) }
end

# app/models/person.rb
class Person < ApplicationRecord
  belongs_to :tree
  belongs_to :birth_union, class_name: "Union", optional: true
  belongs_to :single_parent, class_name: "Person", optional: true
  
  has_many :unions_as_partner1, class_name: "Union", foreign_key: :partner1_id
  has_many :unions_as_partner2, class_name: "Union", foreign_key: :partner2_id
  has_many :children, class_name: "Person", foreign_key: :birth_union_id, primary_key: :birth_union_id
  
  has_one_attached :avatar
  
  validates :first_name, presence: true
  
  scope :active, -> { where(deleted_at: nil) }
  
  def full_name
    [first_name, middle_name, last_name].compact.join(" ")
  end
  
  def unions
    Union.where("partner1_id = ? OR partner2_id = ?", id, id)
  end
end

# app/models/union.rb
class Union < ApplicationRecord
  belongs_to :tree
  belongs_to :partner1, class_name: "Person"
  belongs_to :partner2, class_name: "Person", optional: true
  
  has_many :children, class_name: "Person", foreign_key: :birth_union_id
  
  scope :active, -> { where(deleted_at: nil) }
end
```

### 2.3 Контроллеры

```ruby
# app/controllers/trees_controller.rb
class TreesController < ApplicationController
  before_action :set_tree, only: [:show, :edit, :update, :destroy]
  
  def index
    @trees = Current.user.trees.active
  end
  
  def show
    # Turbo Frame для боковой панели
  end
  
  def create
    @tree = Current.user.trees.build(tree_params)
    if @tree.save
      redirect_to @tree
    else
      render :new, status: :unprocessable_entity
    end
  end
  
  private
  
  def tree_params
    params.require(:tree).permit(:name, :description, :is_public)
  end
end
```

### 2.4 API для Cytoscape

```ruby
# app/controllers/api/trees_controller.rb
module Api
  class TreesController < ApplicationController
    def graph_data
      @tree = Tree.find(params[:id])
      
      render json: {
        nodes: build_nodes(@tree),
        edges: build_edges(@tree)
      }
    end
    
    private
    
    def build_nodes(tree)
      person_nodes = tree.people.active.map do |p|
        {
          data: {
            id: "p#{p.id}",
            type: "person",
            label: p.full_name,
            gender: p.gender,
            birth_year: p.birth_date&.year,
            birth_approx: p.birth_date_approx,
            death_year: p.death_date&.year,
            is_living: p.is_living,
            avatar_url: p.avatar.attached? ? url_for(p.avatar) : nil,
            avatar_color: p.avatar_color || "#6366f1"
          }
        }
      end
      
      union_nodes = tree.unions.active.map do |u|
        {
          data: {
            id: "u#{u.id}",
            type: "union",
            union_type: u.union_type,
            year: u.start_date&.year
          }
        }
      end
      
      person_nodes + union_nodes
    end
    
    def build_edges(tree)
      edges = []
      
      # Partner → Union
      tree.unions.active.each do |u|
        edges << { data: { source: "p#{u.partner1_id}", target: "u#{u.id}", type: "partner" } }
        edges << { data: { source: "p#{u.partner2_id}", target: "u#{u.id}", type: "partner" } } if u.partner2_id
      end
      
      # Union → Child
      tree.people.active.where.not(birth_union_id: nil).each do |p|
        edges << { data: { source: "u#{p.birth_union_id}", target: "p#{p.id}", type: "child" } }
      end
      
      # Single Parent → Child
      tree.people.active.where.not(single_parent_id: nil).each do |p|
        edges << { data: { source: "p#{p.single_parent_id}", target: "p#{p.id}", type: "child" } }
      end
      
      edges
    end
  end
end
```

---

## Фаза 3: Cytoscape.js + Dagre

### 3.1 Stimulus контроллер

```javascript
// app/javascript/controllers/tree_canvas_controller.js
import { Controller } from "@hotwired/stimulus"
import cytoscape from "cytoscape"
import dagre from "dagre"
import cytoscapeDagre from "cytoscape-dagre"

// Регистрируем dagre extension
cytoscape.use(cytoscapeDagre)

export default class extends Controller {
  static targets = ["canvas"]
  static values = {
    treeId: Number,
    apiUrl: String
  }
  
  async connect() {
    await this.loadGraphData()
    this.initCytoscape()
    this.bindEvents()
  }
  
  async loadGraphData() {
    const response = await fetch(this.apiUrlValue)
    this.graphData = await response.json()
  }
  
  initCytoscape() {
    this.cy = cytoscape({
      container: this.canvasTarget,
      elements: this.graphData,
      
      style: [
        // Стили для людей
        {
          selector: 'node[type="person"]',
          style: {
            'width': 120,
            'height': 150,
            'shape': 'round-rectangle',
            'background-color': 'data(avatar_color)',
            'label': 'data(label)',
            'text-valign': 'bottom',
            'text-margin-y': 10,
            'font-size': 12,
            'font-weight': 500,
            'border-width': 3,
            'border-color': '#e5e7eb'
          }
        },
        // Мужчины
        {
          selector: 'node[type="person"][gender="male"]',
          style: {
            'background-color': '#3b82f6',
            'border-color': '#1d4ed8'
          }
        },
        // Женщины
        {
          selector: 'node[type="person"][gender="female"]',
          style: {
            'background-color': '#ec4899',
            'border-color': '#be185d'
          }
        },
        // Умершие
        {
          selector: 'node[type="person"][?is_living=false]',
          style: {
            'opacity': 0.7,
            'border-style': 'dashed'
          }
        },
        // Union узлы (невидимые)
        {
          selector: 'node[type="union"]',
          style: {
            'width': 20,
            'height': 20,
            'shape': 'ellipse',
            'background-color': '#9ca3af',
            'opacity': 0.5
          }
        },
        // Рёбра партнёров
        {
          selector: 'edge[type="partner"]',
          style: {
            'width': 4,
            'line-color': '#6b7280',
            'curve-style': 'straight'
          }
        },
        // Рёбра дети
        {
          selector: 'edge[type="child"]',
          style: {
            'width': 2,
            'line-color': '#9ca3af',
            'curve-style': 'bezier',
            'target-arrow-shape': 'triangle',
            'target-arrow-color': '#9ca3af'
          }
        }
      ],
      
      layout: {
        name: 'dagre',
        rankDir: 'TB',
        nodeSep: 80,
        rankSep: 120,
        ranker: 'network-simplex'
      }
    })
  }
  
  bindEvents() {
    // Клик по человеку — открыть боковую панель
    this.cy.on('tap', 'node[type="person"]', (event) => {
      const personId = event.target.id().replace('p', '')
      this.openPersonPanel(personId)
    })
    
    // Двойной клик — редактирование
    this.cy.on('dbltap', 'node[type="person"]', (event) => {
      const personId = event.target.id().replace('p', '')
      this.editPerson(personId)
    })
  }
  
  openPersonPanel(personId) {
    // Turbo Frame для боковой панели
    const frame = document.getElementById('person-panel')
    frame.src = `/trees/${this.treeIdValue}/people/${personId}`
  }
  
  editPerson(personId) {
    Turbo.visit(`/trees/${this.treeIdValue}/people/${personId}/edit`)
  }
  
  // Actions для кнопок управления
  zoomIn() {
    this.cy.zoom(this.cy.zoom() * 1.2)
  }
  
  zoomOut() {
    this.cy.zoom(this.cy.zoom() / 1.2)
  }
  
  fit() {
    this.cy.fit(50)
  }
  
  changeDirection(event) {
    const direction = event.target.value // TB, BT, LR, RL
    this.cy.layout({
      name: 'dagre',
      rankDir: direction,
      nodeSep: 80,
      rankSep: 120
    }).run()
  }
}
```

### 3.2 View с канвасом

```erb
<%# app/views/trees/show.html.erb %>
<div class="h-screen flex" 
     data-controller="tree-canvas"
     data-tree-canvas-tree-id-value="<%= @tree.id %>"
     data-tree-canvas-api-url-value="<%= api_tree_graph_data_path(@tree) %>">
  
  <%# Канвас Cytoscape %>
  <div class="flex-1 relative">
    <div data-tree-canvas-target="canvas" class="absolute inset-0"></div>
    
    <%# Панель управления %>
    <div class="absolute top-4 left-4 bg-white rounded-lg shadow-lg p-2 flex gap-2">
      <button data-action="click->tree-canvas#zoomIn" class="p-2 hover:bg-gray-100 rounded">
        <svg class="w-5 h-5"><!-- + --></svg>
      </button>
      <button data-action="click->tree-canvas#zoomOut" class="p-2 hover:bg-gray-100 rounded">
        <svg class="w-5 h-5"><!-- - --></svg>
      </button>
      <button data-action="click->tree-canvas#fit" class="p-2 hover:bg-gray-100 rounded">
        <svg class="w-5 h-5"><!-- fit --></svg>
      </button>
      <select data-action="change->tree-canvas#changeDirection" class="border rounded px-2">
        <option value="TB">↓ Сверху вниз</option>
        <option value="BT">↑ Снизу вверх</option>
        <option value="LR">→ Слева направо</option>
        <option value="RL">← Справа налево</option>
      </select>
    </div>
  </div>
  
  <%# Боковая панель (Turbo Frame) %>
  <turbo-frame id="person-panel" class="w-96 border-l bg-white overflow-y-auto">
    <div class="p-6 text-center text-gray-500">
      Выберите человека на дереве
    </div>
  </turbo-frame>
</div>
```

### 3.3 Turbo Streams для реального времени

```ruby
# app/controllers/people_controller.rb
def create
  @person = @tree.people.build(person_params)
  
  if @person.save
    respond_to do |format|
      format.turbo_stream {
        # Добавить узел в Cytoscape через Stimulus
        render turbo_stream: turbo_stream.append("flash", 
          partial: "people/created", 
          locals: { person: @person })
      }
      format.html { redirect_to @tree }
    end
  end
end
```

```erb
<%# app/views/people/_created.turbo_stream.erb %>
<turbo-stream action="append" target="cytoscape-events">
  <template>
    <div data-action="tree-canvas:addNode"
         data-node='<%= @person.to_cytoscape_node.to_json %>'>
    </div>
  </template>
</turbo-stream>
```

---

## Фаза 4: SaaS Биллинг

### 4.1 Миграции

```bash
bin/rails generate model Plan \
  slug:string:uniq \
  name:string \
  description:text \
  price_monthly_cents:integer \
  price_yearly_cents:integer \
  currency:string \
  max_trees:integer \
  max_people_per_tree:integer \
  max_storage_mb:integer \
  features:jsonb \
  is_active:boolean \
  position:integer

bin/rails generate model Subscription \
  user:references \
  plan:references \
  status:string \
  billing_period:string \
  current_period_start:datetime \
  current_period_end:datetime \
  trial_ends_at:datetime \
  canceled_at:datetime \
  cancel_at_period_end:boolean \
  payment_provider:string \
  external_id:string
```

### 4.2 Seeds для планов

```ruby
# db/seeds.rb
Plan.find_or_create_by!(slug: "free") do |p|
  p.name = "Бесплатный"
  p.price_monthly_cents = 0
  p.max_trees = 1
  p.max_people_per_tree = 50
  p.max_storage_mb = 100
  p.features = {}
  p.is_active = true
  p.position = 0
end

Plan.find_or_create_by!(slug: "pro") do |p|
  p.name = "Pro"
  p.price_monthly_cents = 29900
  p.price_yearly_cents = 299000
  p.max_trees = 5
  p.max_people_per_tree = 500
  p.max_storage_mb = 5120
  p.features = { export_pdf: true, export_gedcom: true }
  p.is_active = true
  p.position = 1
end

Plan.find_or_create_by!(slug: "family") do |p|
  p.name = "Семейный"
  p.price_monthly_cents = 49900
  p.price_yearly_cents = 499000
  p.max_trees = nil
  p.max_people_per_tree = nil
  p.max_storage_mb = 51200
  p.features = { export_pdf: true, export_gedcom: true, collaboration: true }
  p.is_active = true
  p.position = 2
end
```

### 4.3 YooKassa интеграция

```ruby
# Gemfile
gem "yookassa"
```

```ruby
# config/initializers/yookassa.rb
Yookassa.configure do |config|
  config.shop_id = Rails.application.credentials.dig(:yookassa, :shop_id)
  config.api_key = Rails.application.credentials.dig(:yookassa, :api_key)
end
```

```ruby
# app/services/payment_service.rb
class PaymentService
  def create_subscription(user, plan, billing_period)
    amount = billing_period == "yearly" ? plan.price_yearly_cents : plan.price_monthly_cents
    
    payment = Yookassa::Payment.create(
      amount: { value: (amount / 100.0).to_s, currency: "RUB" },
      confirmation: { type: "redirect", return_url: success_url },
      capture: true,
      description: "Подписка #{plan.name}",
      metadata: { user_id: user.id, plan_id: plan.id, billing_period: billing_period },
      save_payment_method: true
    )
    
    payment.confirmation.confirmation_url
  end
  
  def handle_webhook(notification)
    payment = notification.object
    return unless payment.status == "succeeded"
    
    user = User.find(payment.metadata["user_id"])
    plan = Plan.find(payment.metadata["plan_id"])
    
    user.subscriptions.create!(
      plan: plan,
      status: "active",
      billing_period: payment.metadata["billing_period"],
      current_period_start: Time.current,
      current_period_end: calculate_period_end(payment.metadata["billing_period"]),
      payment_provider: "yookassa",
      external_id: payment.id
    )
  end
end
```

### 4.4 Проверка лимитов

```ruby
# app/models/concerns/plan_limits.rb
module PlanLimits
  extend ActiveSupport::Concern
  
  def can_create_tree?
    return true if current_plan.max_trees.nil?
    trees.active.count < current_plan.max_trees
  end
  
  def can_add_person?(tree)
    return true if current_plan.max_people_per_tree.nil?
    tree.people.active.count < current_plan.max_people_per_tree
  end
  
  def current_plan
    active_subscription&.plan || Plan.find_by!(slug: "free")
  end
  
  def active_subscription
    subscriptions.where(status: "active").order(created_at: :desc).first
  end
end
```

---

## Фаза 5: Деплой (Kamal 2)

### 5.1 Подготовка сервера

```bash
# На сервере (Ubuntu 22.04+)
apt update && apt upgrade -y
apt install -y docker.io docker-compose
usermod -aG docker $USER
```

### 5.2 Kamal конфигурация

```bash
# Локально
gem install kamal
kamal init
```

```yaml
# config/deploy.yml
service: roots

image: your-registry/roots

servers:
  web:
    hosts:
      - 123.45.67.89
    labels:
      traefik.http.routers.roots.rule: Host(`roots.example.com`)
      traefik.http.routers.roots.tls: true
      traefik.http.routers.roots.tls.certresolver: letsencrypt

registry:
  server: ghcr.io
  username:
    - KAMAL_REGISTRY_USERNAME
  password:
    - KAMAL_REGISTRY_PASSWORD

env:
  clear:
    RAILS_ENV: production
    RAILS_LOG_TO_STDOUT: true
  secret:
    - RAILS_MASTER_KEY
    - DATABASE_URL
    - REDIS_URL
    - GOOGLE_CLIENT_ID
    - GOOGLE_CLIENT_SECRET
    - TELEGRAM_BOT_TOKEN
    - YOOKASSA_SHOP_ID
    - YOOKASSA_API_KEY

builder:
  multiarch: false

accessories:
  db:
    image: postgres:16
    host: 123.45.67.89
    port: 5432
    env:
      secret:
        - POSTGRES_PASSWORD
    directories:
      - data:/var/lib/postgresql/data
  
  redis:
    image: redis:7
    host: 123.45.67.89
    port: 6379
    directories:
      - data:/data

traefik:
  options:
    publish:
      - "443:443"
    volume:
      - "/letsencrypt:/letsencrypt"
  args:
    entrypoints.websecure.address: ":443"
    certificatesresolvers.letsencrypt.acme.email: "admin@example.com"
    certificatesresolvers.letsencrypt.acme.storage: "/letsencrypt/acme.json"
    certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint: "web"
```

### 5.3 Dockerfile

```dockerfile
# Dockerfile
FROM ruby:3.3-slim

RUN apt-get update -qq && \
    apt-get install -y build-essential libpq-dev nodejs npm curl && \
    npm install -g yarn

WORKDIR /app

COPY Gemfile Gemfile.lock ./
RUN bundle config set --local deployment true && \
    bundle config set --local without 'development test' && \
    bundle install

COPY . .

RUN bundle exec rails assets:precompile

EXPOSE 3000

CMD ["bundle", "exec", "rails", "server", "-b", "0.0.0.0"]
```

### 5.4 Первый деплой

```bash
# Установить секреты
kamal env push

# Настроить сервер
kamal server bootstrap

# Деплой
kamal deploy
```

### 5.5 Миграции

```bash
kamal app exec 'rails db:migrate'
kamal app exec 'rails db:seed'
```

---

## ✅ Чеклист готовности MVP

| # | Компонент | Статус |
|---|-----------|--------|
| 1 | Rails 8 + PostgreSQL | ⬜ |
| 2 | Tailwind CSS | ⬜ |
| 3 | Importmaps + Cytoscape | ⬜ |
| 4 | Аутентификация (email) | ⬜ |
| 5 | OAuth Google | ⬜ |
| 6 | OAuth Telegram | ⬜ |
| 7 | CRUD Trees | ⬜ |
| 8 | CRUD People | ⬜ |
| 9 | CRUD Unions | ⬜ |
| 10 | Cytoscape визуализация | ⬜ |
| 11 | Dagre layout | ⬜ |
| 12 | Turbo Frames (боковая панель) | ⬜ |
| 13 | Турбо Streams (realtime) | ⬜ |
| 14 | Тарифные планы | ⬜ |
| 15 | YooKassa оплата | ⬜ |
| 16 | Kamal деплой | ⬜ |

---

## 🔗 Полезные ссылки

- [Rails 8 Authentication](https://guides.rubyonrails.org/security.html)
- [Cytoscape.js Docs](https://js.cytoscape.org/)
- [Dagre Layout](https://github.com/cytoscape/cytoscape.js-dagre)
- [Hotwire Handbook](https://hotwired.dev/)
- [Kamal 2 Docs](https://kamal-deploy.org/)
- [YooKassa API](https://yookassa.ru/developers)
