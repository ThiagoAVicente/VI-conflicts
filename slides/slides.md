---
theme: default
title: Conflicts in Brazil
info: Final presentation, Information Visualisation 2026/27, Universidade de Aveiro.
colorSchema: light
aspectRatio: 16/9
transition: fade
drawings:
  enabled: false
layout: cover
background: /photos/alemao-2010.jpg
class: text-white
---

<!--
10 minutes in total: about 9 min of slides + 1 min of video (the demo slide).
Speaker notes (like this one) hold the timing of each slide; see them with the presenter mode (p).
-->

# Conflicts in Brazil

A visual exploration of organised violence, 1993–2025

<div class="mt-12">
<span>Tiago Oliveira 118772</span> · <span>Thiago Vicente 121497</span>
</div>

<div class="mt-2 text-sm opacity-80">
Information Visualisation 2026/27 · DETI, Universidade de Aveiro · <span>TP1</span> · 30 November 2026
</div>

<div class="abs-br m-4 text-xs opacity-70">
Complexo do Alemão, Rio de Janeiro, 2010 · Agência Brasil, CC BY 3.0 BR
</div>

<style>
.slidev-layout.cover {
  background-image: linear-gradient(rgba(0, 0, 0, 0.62), rgba(0, 0, 0, 0.62)),
    url(/photos/alemao-2010.jpg) !important;
}
.slidev-layout.cover h1 + p { opacity: 0.85; }
</style>

<!-- 0:10 -->

---
layout: image-right
image: /photos/manaus-2017.jpg
---

# The phenomenon and its users

<p class="!opacity-100">Almost all of it is fighting between drug-trafficking factions: Comando Vermelho (CV), PCC, GDE and dozens of local gangs.</p>

<div class="grid grid-cols-2 gap-4 my-4 stat">
  <div><b>3,060</b><span>deaths in 2017, the worst year</span></div>
  <div><b>52%</b><span>of all deaths were in Ceará</span></div>
</div>

**Users:** journalists, researchers and students who follow public security. No prior knowledge of the data; on a computer they look for **where**, **when** and **who**.

<div class="abs-br mr-3 mb-10 max-w-[45%] text-right text-xs text-white bg-black/60 px-2 py-1 rounded">
Manaus, January 2017: police enter a jail after faction massacres · Marcelo Camargo/Agência Brasil, CC BY 2.0
</div>

<!-- 0:45 -->

---

# The data: UCDP Georeferenced Event Dataset

<div class="grid grid-cols-4 gap-4 text-center stat my-6">
  <div><b>8,578</b><span>events</span></div>
  <div><b>19,913</b><span>deaths</span></div>
  <div><b>1993–2025</b><span>33 years</span></div>
  <div><b>11 / 49</b><span>fields used</span></div>
</div>

<div class="grid grid-cols-[1fr_1.3fr] gap-8">
<div>

**An event** is one use of armed force by an organised group, against another group or against civilians, that killed at least one person at a given place and date.

</div>
<div>

| Field                   | Used for                       |
| ----------------------- | ------------------------------ |
| `year`                  | slider, charts over time       |
| `type_of_violence`      | faction vs faction / civilians |
| `best`                  | deaths (best estimate)         |
| `side_a/b`, `dyad_name` | groups and conflicts           |
| `adm_1`, `adm_2`        | state, municipality            |
| `lat/lon`, `where_prec` | dots on the map                |

<div class="soft mt-2">
Source: UCDP GED Global v26.1, Brazil only (CSV), ucdp.uu.se · borders: geodata-br-states (MIT), simplified with a Python script
</div>

</div>
</div>

<!-- 0:45 -->

---

# Questions the visualisations answer

|        | Question                            | Answered in                                  |
| ------ | ----------------------------------- | -------------------------------------------- |
| **Q1** | Where is the violence concentrated? | View 1 · maps, side panel                    |
| **Q2** | How does it change over time?       | View 1 · slider, heatmap · View 2 · groups over time |
| **Q3** | Which groups fight each other?      | View 2 · network, rivals                     |
| **Q4** | Where do they fight?                | View 2 · map of places                       |

<style>
table { font-size: 1.05rem; }
</style>

<!-- 0:40 -->

---

# A human-centred process, in two iterations

<div class="grid grid-cols-4 gap-4 mt-8">
  <div class="card"><h3>1 · Design</h3>Data, users, questions; paper prototype</div>
  <div class="card"><h3>2 · Test</h3>Paper prototype, with classmates (26/10)</div>
  <div class="card"><h3>3 · Build</h3>d3.js prototype from the test results</div>
  <div class="card"><h3>4 · Test</h3>Heuristic evaluation and user tests, then fixes</div>
</div>

<p class="mt-10">Result: a home page, two linked views and a findings page.</p>

<!-- 0:40 -->

---

# View 1 · States: where and when <span class="op-50">(Q1, Q2)</span>

<div class="grid grid-cols-[2fr_1fr] gap-6 items-start">
<img src="/img/v1_maps.png" class="shot" />
<div>

- Choropleth: each state's share of Brazil
- <span class="deaths">Deaths</span> and/or <span class="events">events</span>
- One year, two years compared, or a period; **Play**
- Type-of-event filter
- Click a state: main conflicts, deaths per year

</div>
</div>

<!-- 0:50 -->

---

# View 1 · How the violence spread <span class="op-50">(Q2)</span>

<div class="grid grid-cols-[2.2fr_1fr] gap-6 items-start">
<div class="flex flex-col gap-2">
  <img src="/img/v1_heatmap.png" class="shot" />
  <img src="/img/v1_compare.png" class="shot" />
</div>
<div>

**Heatmap**: states by region × years, log colour scale

Ceará explodes in 2017–2021, then the violence moves across the North-East and North

**Lines**: selected states over time

</div>
</div>

<!-- 0:40 -->

---

# View 2 · Who fought whom, and where <span class="op-50">(Q3, Q4)</span>

<div class="grid grid-cols-2 gap-6 items-start">
<div>
  <img src="/img/v2_network.png" class="shot" />
  <div class="soft mt-1">Groups and their conflicts · size and width = deaths · dashed = attacks on civilians</div>
</div>
<div>
  <img src="/img/v2_map.png" class="shot" />
  <div class="soft mt-1">Map zoomed into Ceará · dot area = deaths · <b>hatched</b>: the 62 records that only give the state</div>
</div>
</div>

<!-- 0:50 -->

---

# View 2 · Rivals and trends <span class="op-50">(Q3, Q2)</span>

<div class="grid grid-cols-[1.1fr_1fr] gap-6 items-center mb-3">
  <img src="/img/v2_rivals.png" class="shot" />
  <div><b>Who a group fought</b>: its rivals, by deaths or events, in the years of the slider</div>
</div>

<img src="/img/v2_compare.png" class="shot" />
<div class="soft mt-1"><b>Compare groups over time</b>: up to 8 groups, added up or per year</div>

<!-- 0:40 -->

---

# Design choices

<div class="grid grid-cols-3 gap-4 mt-6">
  <div class="card"><h3>Overview first</h3>Maps, heatmap of every state</div>
  <div class="card"><h3>Zoom and filter</h3>Years, type, state zoom, graph builder</div>
  <div class="card"><h3>Details on demand</h3>Side panel, tooltips, rivals, hover</div>
</div>

<div class="mt-8">

- One hue per metric: <span class="deaths">red = deaths</span>, <span class="events">blue = events</span>
- Colour-blind-safe categories; colour never works alone (legends, labels, tooltips)
- Linked views: a conflict in View 1 opens in View 2

</div>

<!-- 0:35 -->

---

# Paper prototype test

<div class="soft -mt-2 mb-4">26/10 · 5 classmates · low-fidelity prototype with three views</div>

<div class="grid grid-cols-[1fr_1.15fr] gap-8 items-start text-base">
<div>

### Tasks

1. Faction vs faction conflicts in Bahia in 2019
2. *Os Manos* vs *Anti-Bala*, 2015–2025
3. News coverage of the conflicts (View 3)

### What changed

- View 3 (news) **dropped**
- **More details** and **enhanced interactions** on the other views

</div>
<div>
  <img src="/img/proto_view3.jpg" class="shot" />
  <div class="soft mt-1 text-center">View 3 on paper: who reported the events of each state (dropped)</div>
</div>
</div>

<!-- 0:15 -->

---

# User tests

<div class="soft -mt-2 mb-3">3 participants (informatics students) · 7 tasks · ease from 1 to 5 · every participant did every task</div>

<div class="grid grid-cols-[2.4fr_1fr] gap-6 items-start">
<div>

| | Task | Ease | Mean time |
|---|---|---|---|
| T1 | Which state had the most deaths in 2023? | 4.7 | 0:30 |
| T2 | Ceará vs Rio Grande do Sul over the years: which was higher? | 4.7 | 0:36 |
| T3 | 2016 vs 2017: which states rose the most? | 4.7 | 0:44 |
| T4 | Who did the PCC fight the most? | 4.3 | 1:06 |
| T5 | Graph of CV, PCC and GDE: which pair had the most deaths? | 4.3 | 0:53 |
| T6 | Where did CV and PCC fight in the North-East? | 4.3 | 0:21 |
| T7 | In which year did Bahia have the most deaths? | 4.0 | 0:49 |

</div>
<div>

<div class="stat mb-4"><b>4.4 / 5</b><span>mean ease</span></div>

- View 1 (T1–3, T7): ease 4.5, about 0:40
- View 2 (T4–6): ease 4.3, about 0:47; T4 the slowest

</div>
</div>

<style>
table { font-size: 0.85rem; }
td, th { padding: 0.2rem 0.5rem !important; }
</style>

<!-- 0:15 -->

---

# Heuristic evaluation

<div class="soft -mt-2 mb-4">Forsell & Johansson (2010) heuristics · Nielsen severity 0–4 · 2 evaluators (the authors) · 5 problems, 4 of them on orientation and help</div>

| Sev. | Heuristic | Problem | What we did |
|---|---|---|---|
| **3** | Orientation &amp; help | No description of the slider modes and Play | **Fixed**: a line under the slider explains each one |
| **3** | Orientation &amp; help | No search to add groups to the comparison (View 2) | **Fixed**: the same search box as the graph |
| **2** | Orientation &amp; help | Play over a period did not make sense | **Fixed**: it plays from the first year to the last |
| **2** | Orientation &amp; help | No undo / redo | Kept: easy to undo by hand, and *Reset all* |
| **1** | Spatial organization | "Who a group fought" leaves blank space | Kept |

<style>
table { font-size: 0.95rem; }
</style>

<!-- 0:15 -->


---

# What changed · deaths in red

<div class="soft -mt-2 mb-4">Testers expected deaths in red, and the colour changed with the metric (T1)</div>

<div class="grid grid-cols-2 gap-6 items-start">
<div>
  <img src="/img/chg_colour_before.png" class="shot" />
  <div class="soft mt-1 text-center">Before</div>
</div>
<div>
  <img src="/img/chg_colour_after.png" class="shot" />
  <div class="soft mt-1 text-center">After: red = deaths, blue = events, in every chart</div>
</div>
</div>

<!-- 0:20 -->

---

# What changed · the graph is built, not dumped

<div class="soft -mt-2 mb-4">"Add all" put 33 groups on screen and made the graph confusing (T5)</div>

<div class="grid grid-cols-2 gap-6 items-start">
<div>
  <img src="/img/chg_graph_before.png" class="shot h-80 mx-auto" />
  <div class="soft mt-1 text-center">Before</div>
</div>
<div>
  <img src="/img/chg_graph_after.png" class="shot h-80 mx-auto" />
  <div class="soft mt-1 text-center">After: it opens with the largest factions, and groups are added from the rivals or the search</div>
</div>
</div>

<!-- 0:20 -->

---

# What changed · a hint to scroll

<div class="soft -mt-2 mb-4">Testers did not see the charts under the map (T2)</div>

<div class="flex flex-col gap-4">
<div>
  <img src="/img/chg_hint_before.png" class="shot" />
  <div class="soft mt-1 text-center">Before</div>
</div>
<div>
  <img src="/img/chg_hint_after.png" class="shot" />
  <div class="soft mt-1 text-center">After: a "Scroll for more" button while there is more below</div>
</div>
</div>

<!-- 0:15 -->

---

# What changed · search in the comparison

<div class="soft -mt-2 mb-4">Heuristic evaluation, severity 3: no search to add groups to the comparison of View 2</div>

<div class="grid grid-cols-2 gap-10 items-start">
<div>
  <img src="/img/chg_search_before.png" class="shot h-72 mx-auto" />
  <div class="soft mt-1 text-center">Before: scroll a list of 33 groups</div>
</div>
<div>
  <img src="/img/chg_search_after.png" class="shot h-72 mx-auto" />
  <div class="soft mt-1 text-center">After: type to find a group; the picked ones stay on top</div>
</div>
</div>

<!-- 0:15 -->

---

# What we found

| | Answer |
|---|---|
| **Q1** Where? | **Ceará: 52% of all deaths**, almost all from one war, CV vs GDE (10,165) |
| **Q2** When? | 911 deaths in 1993–2015, **3,060 in 2017 alone**; from 1–3 states a year to **18 in 2022** |
| **Q3** Who? | The **CV is in 83% of the deaths**; its rivals went from 5 (1993–2015) to 14 (2016–2025) |
| **Q4** Where do they fight? | **CV vs PCC across the country**, local wars in one state; the largest places are state capitals |

<div class="soft mt-4">Each finding, with screenshots and the steps to reach it: the <b>Findings</b> page of the site</div>

<style>
table { font-size: 1.05rem; }
</style>

<!-- 0:45 -->

---
layout: section
---

# Demo video

<!--
1:00. To play the video inside the slides, put it in public/demo.mp4 and replace this slide's content with:
<video src="/demo.mp4" controls class="h-full mx-auto" />
-->

---

# Credits, AI use and work split

<div class="grid grid-cols-3 gap-6 mt-2 text-base">
<div>

### Non-original code and data

- d3.js v7 (CDN)
- UCDP GED v26.1
- geodata-br-states (MIT)
- Map approach (GeoJSON, `d3.geoPath`, `d3.rollup`) from the D3 lab lessons
- Node drag: `d3.drag` + `d3.forceSimulation` pattern from the d3-force docs
- Photos: Wikimedia Commons (Agência Brasil, CC BY; Fortaleza, public domain)

</div>
<div>

### Use of AI

- **Claude (Anthropic)**: help writing the code of Views 1 and 2 and the data preparation script
- Also used to review the code against the course style guide, write the texts of the home and findings pages, and draft these slides
- The group reviewed everything and is responsible for the content

</div>
<div>

### Work split

| Student                          | Work                          |
| -------------------------------- | ----------------------------- |
| Tiago Oliveira | 50% |
| Thiago Vicente | 50% |

</div>
</div>

<!-- 0:30 -->

---
layout: image-left
image: /photos/fortaleza-2012.jpg
---

# Try it yourself

<p class="text-xl leading-normal !opacity-100">Half of all deaths came from one conflict, <b>CV vs GDE in Ceará</b>, mostly in 2017–2021. Since then the violence has spread across the North and North-East.</p>

<div class="flex items-end gap-6 mt-6">
  <img src="/qr.svg" class="w-36" />
  <p class="text-xl font-bold">Questions?</p>
</div>

<div class="soft mt-3 whitespace-nowrap">
  <a href="https://thiagoavicente.github.io/VI-conflicts/">thiagoavicente.github.io/VI-conflicts</a><br>
  <a href="https://github.com/ThiagoAVicente/VI-conflicts">github.com/ThiagoAVicente/VI-conflicts</a>
</div>

<div class="abs-bl m-3 max-w-[45%] text-xs text-white bg-black/60 px-2 py-1 rounded">
Favela da Baixada, Fortaleza (Ceará), 2012 · PauloHenrique, public domain
</div>

<!-- 0:10 -->
