# 🗄️ Data Schema — Roots.db

> Сердце приложения. Схему можно визуализировать на [dbdiagram.io](https://dbdiagram.io/d)

---

## 1. Код для dbdiagram.io

```dbml
// Roots.db - Family Tree Schema

Table users {
  id integer [pk]
  email varchar [unique, not null]
  password_digest varchar [not null]
  created_at datetime
  updated_at datetime
}

Table sessions {
  id integer [pk]
  user_id integer [ref: > users.id]
  ip_address varchar
  user_agent text
  created_at datetime
}

Table trees {
  id integer [pk]
  user_id integer [ref: > users.id]
  name varchar [default: 'Моё семейное дерево']
  description text
  public boolean [default: false]
  public_slug varchar [unique]
  created_at datetime
  updated_at datetime
}

Table people {
  id integer [pk]
  tree_id integer [ref: > trees.id]
  first_name varchar [not null]
  last_name varchar
  maiden_name varchar
  middle_name varchar
  gender varchar [note: 'male, female, other']
  birth_date date
  birth_date_approx boolean [default: false]
  birth_place varchar
  death_date date
  death_date_approx boolean [default: false]
  death_place varchar
  is_living boolean [default: true]
  bio text
  notes text
  created_at datetime
  updated_at datetime
}

Table relationships {
  id integer [pk]
  tree_id integer [ref: > trees.id]
  person1_id integer [ref: > people.id]
  person2_id integer [ref: > people.id]
  relationship_type varchar [note: 'parent_child, spouse, adopted']
  marriage_date date
  divorce_date date
  created_at datetime
  updated_at datetime
}
```

---

## 2. Visual Schema

```
┌────────────┐       ┌────────────┐       ┌────────────────┐
│   User     │──1:N──│   Tree     │──1:N──│    Person      │
├────────────┤       ├────────────┤       ├────────────────┤
│ email      │       │ name       │       │ first_name     │
│ password   │       │ public     │       │ last_name      │
└────────────┘       │ public_slug│       │ gender         │
                     └────────────┘       │ birth_date     │
                                          │ death_date     │
                                          │ bio            │
                                          └───────┬────────┘
                                                  │
                                         ┌────────┴────────┐
                                         │  Relationship   │
                                         ├─────────────────┤
                                         │ person1_id      │
                                         │ person2_id      │
                                         │ type            │
                                         │ marriage_date   │
                                         └─────────────────┘
```

---

## 3. Relationship Types

| Type | person1 | person2 | Описание |
|------|---------|---------|----------|
| `parent_child` | Родитель | Ребёнок | Биологический родитель |
| `spouse` | Супруг 1 | Супруг 2 | Брак |
| `adopted` | Приёмный родитель | Ребёнок | Усыновление |

---

## 4. JSON для Cytoscape.js

```json
{
  "nodes": [
    { "data": { "id": "1", "label": "Иван Петров", "gender": "male" } },
    { "data": { "id": "2", "label": "Мария Петрова", "gender": "female" } }
  ],
  "edges": [
    { "data": { "source": "1", "target": "2", "type": "spouse" } }
  ]
}
```

---

## 5. SQLite Optimizations

```ruby
# config/initializers/sqlite.rb
ActiveRecord::Base.connection.execute('PRAGMA journal_mode=WAL;')
ActiveRecord::Base.connection.execute('PRAGMA synchronous=NORMAL;')
ActiveRecord::Base.connection.execute('PRAGMA cache_size=10000;')
```
