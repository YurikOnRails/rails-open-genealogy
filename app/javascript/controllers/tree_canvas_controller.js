import { Controller } from "@hotwired/stimulus"
import cytoscape from "cytoscape"
import dagre from "dagre"
import cytoscapeDagre from "cytoscape-dagre"

// Регистрируем dagre extension
cytoscape.use(cytoscapeDagre)

/**
 * Tree Canvas Controller
 * 
 * Управляет визуализацией семейного древа через Cytoscape.js + Dagre
 * 
 * Использование:
 * <div data-controller="tree-canvas"
 *      data-tree-canvas-tree-id-value="1"
 *      data-tree-canvas-api-url-value="/api/trees/1/graph">
 *   <div data-tree-canvas-target="canvas" class="w-full h-full"></div>
 * </div>
 */
export default class extends Controller {
  static targets = ["canvas"]
  static values = {
    treeId: Number,
    apiUrl: String
  }

  async connect() {
    console.log("🌳 TreeCanvas: Initializing...")
    
    // Если есть API URL — загружаем данные с сервера
    if (this.hasApiUrlValue && this.apiUrlValue) {
      await this.loadGraphData()
    } else {
      // Демо-данные для тестирования
      this.graphData = this.getDemoData()
    }
    
    this.initCytoscape()
    this.bindEvents()
    
    console.log("🌳 TreeCanvas: Ready!")
  }

  disconnect() {
    if (this.cy) {
      this.cy.destroy()
    }
  }

  // ============================================
  // Data Loading
  // ============================================
  
  async loadGraphData() {
    try {
      const response = await fetch(this.apiUrlValue, {
        headers: {
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest"
        }
      })
      
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      
      this.graphData = await response.json()
    } catch (error) {
      console.error("🌳 TreeCanvas: Failed to load graph data", error)
      this.graphData = { nodes: [], edges: [] }
    }
  }

  getDemoData() {
    return {
      nodes: [
        // Поколение 1 (дедушки/бабушки)
        { data: { id: "p1", type: "person", label: "Иван Петров", gender: "male", birth_year: 1940, is_living: false, avatar_color: "#3b82f6" } },
        { data: { id: "p2", type: "person", label: "Мария Петрова", gender: "female", birth_year: 1945, is_living: false, avatar_color: "#ec4899" } },
        { data: { id: "u1", type: "union", year: 1965 } },
        
        // Поколение 2 (родители)
        { data: { id: "p3", type: "person", label: "Алексей Петров", gender: "male", birth_year: 1970, is_living: true, avatar_color: "#3b82f6" } },
        { data: { id: "p4", type: "person", label: "Елена Петрова", gender: "female", birth_year: 1972, is_living: true, avatar_color: "#ec4899" } },
        { data: { id: "u2", type: "union", year: 1995 } },
        
        // Поколение 3 (дети)
        { data: { id: "p5", type: "person", label: "Дмитрий Петров", gender: "male", birth_year: 1997, is_living: true, avatar_color: "#3b82f6" } },
        { data: { id: "p6", type: "person", label: "Анна Петрова", gender: "female", birth_year: 2000, is_living: true, avatar_color: "#ec4899" } },
      ],
      edges: [
        // Партнёры → Союзы
        { data: { source: "p1", target: "u1", type: "partner" } },
        { data: { source: "p2", target: "u1", type: "partner" } },
        { data: { source: "p3", target: "u2", type: "partner" } },
        { data: { source: "p4", target: "u2", type: "partner" } },
        
        // Союзы → Дети
        { data: { source: "u1", target: "p3", type: "child" } },
        { data: { source: "u2", target: "p5", type: "child" } },
        { data: { source: "u2", target: "p6", type: "child" } },
      ]
    }
  }

  // ============================================
  // Cytoscape Initialization
  // ============================================

  initCytoscape() {
    this.cy = cytoscape({
      container: this.canvasTarget,
      elements: this.graphData,
      
      // Стили узлов и рёбер
      style: this.getCytoscapeStyles(),
      
      // Настройки взаимодействия
      minZoom: 0.2,
      maxZoom: 3,
      wheelSensitivity: 0.3,
      
      // Начальный layout
      layout: this.getDagreLayout()
    })
  }

  getCytoscapeStyles() {
    return [
      // ====== УЗЛЫ: ЛЮДИ ======
      {
        selector: 'node[type="person"]',
        style: {
          // Размер и форма
          "width": 100,
          "height": 120,
          "shape": "round-rectangle",
          
          // Цвета
          "background-color": "data(avatar_color)",
          "border-width": 3,
          "border-color": "#e5e7eb",
          
          // Текст
          "label": "data(label)",
          "text-valign": "bottom",
          "text-halign": "center",
          "text-margin-y": 8,
          "font-size": 11,
          "font-weight": 500,
          "color": "#374151",
          "text-wrap": "wrap",
          "text-max-width": 90
        }
      },
      
      // Мужчины
      {
        selector: 'node[type="person"][gender="male"]',
        style: {
          "background-color": "#3b82f6",
          "border-color": "#1d4ed8"
        }
      },
      
      // Женщины
      {
        selector: 'node[type="person"][gender="female"]',
        style: {
          "background-color": "#ec4899",
          "border-color": "#be185d"
        }
      },
      
      // Умершие (бледнее + пунктир)
      {
        selector: 'node[type="person"][is_living="false"], node[type="person"][?is_living=false]',
        style: {
          "opacity": 0.65,
          "border-style": "dashed"
        }
      },
      
      // Выделенный узел
      {
        selector: 'node[type="person"]:selected',
        style: {
          "border-width": 4,
          "border-color": "#fbbf24",
          "box-shadow": "0 0 0 4px rgba(251, 191, 36, 0.3)"
        }
      },
      
      // ====== УЗЛЫ: СОЮЗЫ (невидимые коннекторы) ======
      {
        selector: 'node[type="union"]',
        style: {
          "width": 16,
          "height": 16,
          "shape": "ellipse",
          "background-color": "#9ca3af",
          "border-width": 0,
          "opacity": 0.6,
          "label": ""
        }
      },
      
      // ====== РЁБРА: ПАРТНЁРЫ ======
      {
        selector: 'edge[type="partner"]',
        style: {
          "width": 4,
          "line-color": "#6b7280",
          "curve-style": "straight",
          "line-style": "solid"
        }
      },
      
      // ====== РЁБРА: ДЕТИ ======
      {
        selector: 'edge[type="child"]',
        style: {
          "width": 2,
          "line-color": "#9ca3af",
          "curve-style": "bezier",
          "target-arrow-shape": "triangle",
          "target-arrow-color": "#9ca3af",
          "arrow-scale": 0.8
        }
      }
    ]
  }

  getDagreLayout() {
    return {
      name: "dagre",
      rankDir: "TB",           // Top → Bottom
      nodeSep: 60,             // Расстояние между узлами по горизонтали
      rankSep: 100,            // Расстояние между поколениями
      edgeSep: 20,
      ranker: "network-simplex",
      animate: true,
      animationDuration: 500,
      fit: true,
      padding: 50
    }
  }

  // ============================================
  // Event Handling
  // ============================================

  bindEvents() {
    // Клик по человеку
    this.cy.on("tap", 'node[type="person"]', (event) => {
      const personId = event.target.id().replace("p", "")
      this.handlePersonClick(personId)
    })
    
    // Двойной клик — редактирование
    this.cy.on("dbltap", 'node[type="person"]', (event) => {
      const personId = event.target.id().replace("p", "")
      this.handlePersonDoubleClick(personId)
    })
    
    // Hover эффекты
    this.cy.on("mouseover", 'node[type="person"]', (event) => {
      event.target.style("cursor", "pointer")
    })
  }

  handlePersonClick(personId) {
    console.log("👤 Person clicked:", personId)
    
    // Открыть боковую панель через Turbo Frame
    const personPanel = document.getElementById("person-panel")
    if (personPanel && this.hasTreeIdValue) {
      personPanel.src = `/trees/${this.treeIdValue}/people/${personId}`
    }
    
    // Dispatch custom event
    this.dispatch("personSelected", { detail: { personId } })
  }

  handlePersonDoubleClick(personId) {
    console.log("👤 Person double-clicked:", personId)
    
    if (this.hasTreeIdValue) {
      Turbo.visit(`/trees/${this.treeIdValue}/people/${personId}/edit`)
    }
    
    this.dispatch("personEdit", { detail: { personId } })
  }

  // ============================================
  // Public Actions (for buttons)
  // ============================================

  zoomIn() {
    this.cy.zoom({
      level: this.cy.zoom() * 1.3,
      renderedPosition: { x: this.cy.width() / 2, y: this.cy.height() / 2 }
    })
  }

  zoomOut() {
    this.cy.zoom({
      level: this.cy.zoom() / 1.3,
      renderedPosition: { x: this.cy.width() / 2, y: this.cy.height() / 2 }
    })
  }

  fit() {
    this.cy.fit(50)
  }

  center() {
    this.cy.center()
  }

  changeDirection(event) {
    const direction = event.target.value || event.params?.direction || "TB"
    
    this.cy.layout({
      ...this.getDagreLayout(),
      rankDir: direction
    }).run()
  }

  // ============================================
  // API: Add/Remove nodes programmatically
  // ============================================

  addNode(nodeData) {
    this.cy.add({ data: nodeData })
    this.relayout()
  }

  removeNode(nodeId) {
    this.cy.remove(`#${nodeId}`)
    this.relayout()
  }

  relayout() {
    this.cy.layout(this.getDagreLayout()).run()
  }

  // Export graph as PNG
  exportPng() {
    const png64 = this.cy.png({ full: true, scale: 2 })
    const link = document.createElement("a")
    link.download = `family-tree-${this.treeIdValue || "export"}.png`
    link.href = png64
    link.click()
  }
}
