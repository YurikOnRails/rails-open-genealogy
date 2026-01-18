# Pin npm packages by running ./bin/importmap

pin "application"
pin "@hotwired/turbo-rails", to: "turbo.min.js"
pin "@hotwired/stimulus", to: "stimulus.min.js"
pin "@hotwired/stimulus-loading", to: "stimulus-loading.js"
pin_all_from "app/javascript/controllers", under: "controllers"

# Cytoscape.js - Graph visualization library
pin "cytoscape", to: "https://ga.jspm.io/npm:cytoscape@3.30.4/dist/cytoscape.esm.min.js"

# Dagre - Directed graph layout algorithm
pin "dagre", to: "https://ga.jspm.io/npm:dagre@0.8.5/index.js"

# Cytoscape-dagre extension (connects the two)
pin "cytoscape-dagre", to: "https://ga.jspm.io/npm:cytoscape-dagre@2.5.0/cytoscape-dagre.js"

# Dagre dependencies (required for cytoscape-dagre)
pin "graphlib", to: "https://ga.jspm.io/npm:graphlib@2.1.8/index.js"
pin "lodash", to: "https://ga.jspm.io/npm:lodash@4.17.21/lodash.js"
