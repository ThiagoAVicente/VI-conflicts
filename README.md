# Conflicts in Brazil

Visual exploration of organised violence in Brazil (1993-2025), for Information Visualisation 2026/27, University of Aveiro.

`index.html` is the home page: a short introduction to the project and the dataset (and the fields used), with links to the views.

`explore.html` has the two views, switched with the tabs at the top (the year, filters and selection of each view are kept when you switch):

- **View 1** (`#states`): maps of Brazil coloured by the deaths and/or the number of events in each state (the user picks the metric, or both side by side), with a year slider (Single year, Compare two years, or the sum of a Range of years; play goes through the years one at a time, and in a period from its first year to its last), a type-of-event filter, a side panel with the details of a state and bar charts of each metric per year.
- **View 2** (`#groups`): a graph builder: groups are added to the network from the search box or with Add all, and clicking a node takes it out; the links are the conflicts between the groups in the graph (dotted links are attacks on civilians, size and width are deaths). The map of Brazil draws the events of those conflicts as dots (size is deaths) and the year range moves to the years they were active. Events with an exact place (`where_prec` 1-3) are dots; the 62 records with only a state-level location hatch their state instead, with a note under the map.

## How to run

The page loads its data with `d3.csv` and `d3.json`, so it needs a local server (opening the file directly does not work):

```
python3 -m http.server
```

Then open http://localhost:8000/ (index.html, the home page; the views are in explore.html). An internet connection is needed to load d3 from its CDN.

## Folders and files

- `index.html`: the home page (project, dataset, fields used).
- `explore.html`, `style.css`: the page with both views, and the styles of both pages.
- `main.js`: loads the data once, starts the two views and switches between them.
- `view1.js`, `view2.js`: the code of each view (ES modules).
- `data/brazil.csv`: the UCDP GED events, Brazil only.
- `data/states.json`: simplified state borders.
- `scripts/prepare_states.py`: creates `states.json` from the original borders (needs `shapely`).

To recreate it: `python3 scripts/prepare_states.py br_states.json data/states.json`

## Data and credits

- Events: UCDP Georeferenced Event Dataset (GED) Global, version 26.1, filtered to Brazil. https://ucdp.uu.se/downloads/
- State borders: https://github.com/giuliano-macedo/geodata-br-states (MIT licence), simplified by `prepare_states.py`.
- d3.js v7, loaded from https://d3js.org/d3.v7.min.js
- Code style and the map approach (GeoJSON, `d3.geoPath`, `d3.rollup`) follow the D3 lab lessons of the course.
- The drag of the network nodes follows the usual `d3.drag` + `d3.forceSimulation` pattern from the d3-force documentation.

## Use of AI

Claude (Anthropic) was used to help write the code of Views 1 and 2 and the data preparation script. The group is responsible for the content.
