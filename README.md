# Conflicts in Brazil

Visual exploration of organised violence in Brazil from 1993 to 2025, made with d3.js for Information Visualisation 2026/27 (DETI, University of Aveiro).

- **Group:** TP1 · Tiago Oliveira (118772) and Thiago Vicente (121497), 50% each
- **Live version:** https://thiagoavicente.github.io/VI-conflicts/
- **Repository:** https://github.com/ThiagoAVicente/VI-conflicts

## Users and questions

The application is made for journalists, researchers and students who follow public security and organised crime in Brazil. They need no prior knowledge of the dataset and explore it on a computer.

| | Question | Where it is answered |
|---|---|---|
| Q1 | Where is the violence concentrated? | View 1: maps and side panel |
| Q2 | How does it change over time? | View 1: year slider, Play and heatmap · View 2: groups over time |
| Q3 | Which groups fight each other? | View 2: network and "Who a group fought" |
| Q4 | Where do they fight? | View 2: map of places |

The answers, with screenshots, are on the Findings page (`findings.html`).

## How to run

```bash
python3 -m http.server
```

Then open http://localhost:8000/. No other installation is needed. An internet connection is needed to load d3.js from its CDN.

### Recreating the state borders (optional)

`data/states.json` is already in the repository. To create it again from the original borders (needs `pip install shapely`):

```bash
python3 scripts/prepare_states.py br_states.json data/states.json
```

`br_states.json` is the file `geojson/br_states.json` of https://github.com/giuliano-macedo/geodata-br-states.

## Data, libraries and non-original code

- **Events:** Uppsala Conflict Data Program, UCDP Georeferenced Event Dataset (GED) Global, version 26.1, filtered to Brazil. https://ucdp.uu.se/downloads/
- **State borders:** https://github.com/giuliano-macedo/geodata-br-states (MIT licence), simplified by `scripts/prepare_states.py`.
- **d3.js v7**, loaded from https://d3js.org/d3.v7.min.js
- The map approach (GeoJSON, `d3.geoPath`, `d3.rollup`) and the code style follow the D3 lab lessons of the course.
- The drag of the network nodes follows the usual `d3.drag` + `d3.forceSimulation` pattern of the d3-force documentation.
- Photos in the slides: Wikimedia Commons (Agência Brasil, CC BY; Fortaleza, public domain), credited on each slide.

## Use of AI

Claude (Anthropic) was used to help write the code of Views 1 and 2 and the data preparation script, to review the code against the course style guide, to write the texts of the home and findings pages and to draft the slides. The group reviewed all of it and is responsible for the content.
