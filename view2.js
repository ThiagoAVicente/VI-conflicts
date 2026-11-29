// View 2: network of the armed groups (who fought whom) next to a map of the places
// of the selected conflict or group (where). Clicking a link or a group fills the map.
// Pipeline: load data -> preprocess -> draw -> interaction.
// Libraries: d3 v7 (global object d3), loaded in explore.html.

let NET_WIDTH = 800,
    NET_HEIGHT = 400,
    MAP_WIDTH = 620,
    MAP_HEIGHT = 600,
    PLAY_SPEED = 900,
    TRANSITION_TIME = 500;

// people who asked their system for less motion get the changes instantly
import { enableTrackClick, fillYearSelects, showYearSelects, onYearSelect } from "./slider.js";
import { createCompare } from "./compare.js";
import { createRivals } from "./rivals.js";
import { createGroupSearch } from "./groupsearch.js";
import { watchScreenScale } from "./screenscale.js";

// every view looks for its elements inside its own part of the page
let root = d3.select("#view2");

let REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// UCDP where_prec: 1-3 means the event has a municipality, 4 or more means only the state
// or a wider region. Those records cannot be placed on the map, so the whole view leaves
// them out and says so under the map.
let MAX_PRECISION = 3;

// size on screen, in pixels, of the names of the groups and of the state codes of the map (the codes
// grow with the zoom up to the second size); the SVGs scale with the page, so these are turned into
// SVG units with the scale of each SVG on screen (see screenscale.js)
let NODE_NAME_PX = 13,
    MAP_LABEL_PX = 11,
    MAP_LABEL_MAX_PX = 20;

// long names shortened in the labels
let SHORT_NAMES = new Map([ [ "Comando Vermelho", "CV" ] ]);

// colour of the places (the blue of the deaths in View 1)
let PLACE_COLOR = "#c4372b";

// a group that is not in the chart under the slider
let NODE_COLOR = "#77766f";

// size of the places: the area of the dot is the number of deaths and nothing else, so
// the dots of any two selections can be compared (Fortaleza, the largest, has about 1,500 deaths)
let placeRadius = d3.scaleSqrt()
    .domain([ 0, 1500 ])
    .range([ 0, 30 ]);

// the furthest the map zooms in, and the empty margin left around the zoomed state
let MAX_ZOOM = 10,
    ZOOM_PADDING = 0.85;

let events = [],
    geoData,
    minYear,
    maxYear,
    startYear,
    endYear,
    singleYear = false,
    graphGroups = [],
    selectedState = null,
    playTimer = null,
    // while playing: the position of the handle (a fractional year)
    playPosition = null,
    // the number of years after the first one in the window being played: 0 in Single mode,
    // in Range mode the period keeps its width and slides to the right
    playWidth = 0,
    // while a period plays, one year after the other: the period to bring back when it ends
    playPeriod = null;

// while playing, a dot keeps the size of its year and only changes in the middle of the
// way to the next year (this part of the year), so each year can be read before it changes
let MORPH_SHARE = 0.5;

// the node objects are kept between updates, so a group keeps its place in the layout
// when the filters remove it and bring it back
let nodeById = new Map();

// the view opens with an overview: the three biggest factions in the graph and the rivals of the
// Comando Vermelho listed, so the network and the map are never empty at first
let START_GROUPS = [ "Comando Vermelho", "PCC", "GDE" ],
    START_RIVAL = "Comando Vermelho";

// the chart under the slider (see compare.js) and the list of rivals of a group (see rivals.js)
let compare = null,
    rivals = null;

let simulation,
    linkLayer,
    hitLayer,
    nodeLayer,
    nameLayer,
    dotLayer,
    labelLayer,
    // screen pixels per SVG unit of the network and of the map
    netScale = 1,
    mapScale = 1,
    statePaths,
    // the states drawn over with a hatch: their conflicts have deaths with no exact place
    hatchPaths,
    projection,
    mapZoom,
    mapTransform = d3.zoomIdentity;


// ---------------------------------------------------------------- load + preprocess

// keeps the columns of brazil.csv that the view needs, with clean values;
// stateCode is the id of the state in states.json (as in View 1)
function prepareEvents(rows) {
    let codeByName = new Map(geoData.features.map(d => [ d.properties.name, d.id ]));

    return rows.map(d => {
        return {
            year: +d.year,
            type: d.type_of_violence === "2" ? "faction" : "civilians",
            sideA: d.side_a,
            sideB: d.side_b,
            deaths: +d.best,
            precise: +d.where_prec <= MAX_PRECISION,
            lat: +d.latitude,
            lon: +d.longitude,
            place: d.adm_2.replace(/ municipa?lit?y$/i, ""),
            state: d.adm_1.replace(" state", ""),
            stateCode: codeByName.get(d.adm_1.replace(" state", ""))
        };
    });
}

// called by main.js when the data is loaded
export function startView2(geo, rows) {
    geoData = geo;

    let all = prepareEvents(rows);
    // the graph and the lists count every event; the map only draws the ones with an exact place
    events = all;
    setupVis();
}


// ---------------------------------------------------------------- data for the current selection

function getCheckedTypes() {
    let checked = [];

    root.selectAll(".typeFilter input:checked").each(function() {
        checked.push(this.value);
    });
    return checked;
}

function linkKey(sideA, sideB) {
    return sideA + " vs " + sideB;
}

function shortName(name) {
    return SHORT_NAMES.get(name) || name;
}

// events of the checked types, in the zoomed state (if any), in any year.
// Everything else (network, map, caption, the years of a selection) starts from this list,
// so zooming into a state filters the whole view
function getTypeEvents() {
    let types = getCheckedTypes();

    return events.filter(d => types.includes(d.type)
        && (selectedState === null || d.stateCode === selectedState));
}

// events of the checked types inside the year range
function getVisibleEvents() {
    return getTypeEvents().filter(d => d.year >= startYear && d.year <= endYear);
}

// true if the event is a conflict between two groups of the graph (the same ones as the links)
function inSelection(d) {
    return graphGroups.includes(d.sideA) && graphGroups.includes(d.sideB);
}

// nodes: the groups added to the graph; links: every conflict between two of them (in the range)
function buildGraph() {
    let visible = getVisibleEvents();

    let links = d3.rollups(visible.filter(d => graphGroups.includes(d.sideA) && graphGroups.includes(d.sideB)),
        group => ({
            key: linkKey(group[0].sideA, group[0].sideB),
            source: group[0].sideA,
            target: group[0].sideB,
            type: group[0].type,
            deaths: d3.sum(group, d => d.deaths),
            events: group.length
        }),
        d => linkKey(d.sideA, d.sideB))
        .map(d => d[1]);

    // the numbers of a group count all its conflicts, not only the ones with the groups of the graph
    // (zoomed into a state, the groups without events there are left out, so no name is left alone
    // on the graph; they come back with Back to Brazil)
    let shown = graphGroups.filter(name => selectedState === null || visible.some(d => d.sideA === name || d.sideB === name));
    let nodes = shown.map(name => {
        if ( !nodeById.has(name) ) {
            nodeById.set(name, newNode(name));
        }
        let node = nodeById.get(name),
            mine = visible.filter(d => d.sideA === name || d.sideB === name);

        node.deaths = d3.sum(mine, d => d.deaths);
        node.conflicts = new Set(mine.map(d => linkKey(d.sideA, d.sideB))).size;
        return node;
    });

    // sizes relative to the largest group and conflict of the graph
    let nodeRadius = d3.scaleSqrt()
        .domain([ 0, d3.max(nodes, d => d.deaths) || 1 ])
        .range([ 6, 30 ]);
    // square root: a conflict with four times the deaths is twice as thick (a log scale made them look alike)
    let linkWidth = d3.scaleSqrt()
        .domain([ 0, d3.max(links, d => d.deaths) || 1 ])
        .range([ 1, 14 ]);

    nodes.forEach(d => {
        d.r = nodeRadius(d.deaths);
        d.labelWidth = getLabelWidth(d);
    });
    links.forEach(d => d.width = linkWidth(d.deaths));

    return { nodes, links };
}

// size of the names of the groups in SVG units, and the width of a name (about 0.6 of the size per letter)
function getNameSize() {
    return NODE_NAME_PX / netScale;
}

function getLabelWidth(d) {
    return shortName(d.id).length * 0.65 * getNameSize();
}

// the middle of the groups on the x axis (updated by the layout): the names point away from it,
// so they sit on the outside of the graph and not over the lines between the groups
let graphCentre = NET_WIDTH / 2;

function updateGraphCentre(nodes) {
    graphCentre = nodes.length > 0 ? d3.mean(nodes, d => d.x) : NET_WIDTH / 2;
}

// the side of the circle where the name goes: -1 left, 1 right (the other one if it would leave the frame)
function getNameSide(d) {
    let side = d.x < graphCentre ? -1 : 1;

    if ( side < 0 && d.x - d.r - 4 - d.labelWidth < 0 ) {
        side = 1;
    } else if ( side > 0 && d.x + d.r + 4 + d.labelWidth > NET_WIDTH ) {
        side = -1;
    }
    return side;
}

// a new group starts on a ring around the centre, at an angle taken from its name,
// so the layout looks the same each time the page is opened
function newNode(name) {
    let angle = d3.sum(Array.from(name), c => c.charCodeAt(0)) * 2.4;

    return {
        id: name,
        x: NET_WIDTH / 2 + Math.cos(angle) * 150,
        y: NET_HEIGHT / 2 + Math.sin(angle) * 120
    };
}

// the events of the graph that have no exact place (only the state), in the years and types shown,
// added up by state: the map cannot draw them as dots, so it hatches their state instead
function getUnplaced() {
    let types = getCheckedTypes();

    let list = graphGroups.length === 0 ? [] : events.filter(d => !d.precise && inSelection(d)
        && d.year >= startYear && d.year <= endYear && types.includes(d.type)
        && (selectedState === null || d.stateCode === selectedState));

    let byState = d3.rollup(list,
        group => ({
            deaths: d3.sum(group, d => d.deaths),
            events: group.length,
            groups: new Set(group.flatMap(d => [ d.sideA, d.sideB ])),
            pairs: new Set(group.map(d => linkKey(d.sideA, d.sideB)))
        }),
        d => d.stateCode);

    return { list, byState };
}

// the events drawn on the map: the conflicts between the groups of the graph that have an exact place
function getMapEvents(list) {
    return list.filter(d => d.precise && inSelection(d));
}

// the places of those events: one dot per coordinate
function getPlaces() {
    let list = getMapEvents(getVisibleEvents());

    let places = d3.rollups(list,
        group => ({
            key: group[0].lat + "," + group[0].lon,
            lat: group[0].lat,
            lon: group[0].lon,
            place: group[0].place,
            state: group[0].state,
            stateCode: group[0].stateCode,
            deaths: d3.sum(group, d => d.deaths),
            events: group.length,
            years: d3.extent(group, d => d.year),
            groups: new Set(group.flatMap(d => [ d.sideA, d.sideB ])),
            pairs: new Set(group.map(d => linkKey(d.sideA, d.sideB)))
        }),
        d => d.lat + "," + d.lon)
        .map(d => d[1]);

    // the large places are drawn first so the small ones stay on top and can be hovered
    places.sort((a, b) => d3.descending(a.deaths, b.deaths));
    return { list, places };
}

// while playing: every place of the played years, with its deaths in each year, so the dots
// can grow and shrink between the years instead of jumping
function getPlayPlaces() {
    let places = d3.rollups(getMapEvents(getTypeEvents()),
        group => {
            let byYear = d3.rollup(group, g => ({ deaths: d3.sum(g, d => d.deaths), events: g.length }), d => d.year);

            return {
                key: group[0].lat + "," + group[0].lon,
                lat: group[0].lat,
                lon: group[0].lon,
                place: group[0].place,
                state: group[0].state,
                stateCode: group[0].stateCode,
                byYear: byYear,
                groups: new Set(group.flatMap(d => [ d.sideA, d.sideB ])),
                pairs: new Set(group.map(d => linkKey(d.sideA, d.sideB))),
                maxDeaths: d3.max(byYear.values(), d => d.deaths)
            };
        },
        d => d.lat + "," + d.lon)
        .map(d => d[1]);

    places.sort((a, b) => d3.descending(a.maxDeaths, b.maxDeaths));
    return places;
}

function deathsIn(place, year) {
    let value = place.byYear.get(year);
    return value === undefined ? 0 : value.deaths;
}

// the size of a dot at a fractional year of the play: the deaths of the nearest year, blended
// into the next year in the middle of the way (eased, so the dot speeds up and slows down)
function playRadius(place, position) {
    let year = Math.floor(position),
        t = (position - year - (1 - MORPH_SHARE) / 2) / MORPH_SHARE;

    t = REDUCED_MOTION ? Math.round(position - year) : d3.easeCubicInOut(Math.max(0, Math.min(1, t)));

    // the deaths of every year of the window, each one blended into the next
    let deaths = 0;

    for ( let k = 0; k <= playWidth; k++ ) {
        deaths += deathsIn(place, year + k) * (1 - t) + deathsIn(place, year + k + 1) * t;
    }

    return placeRadius(deaths);
}

// ---------------------------------------------------------------- draw

function transitionTime() {
    return REDUCED_MOTION ? 0 : TRANSITION_TIME;
}

function drawNetwork() {
    let svg = d3.select("#network").append("svg")
        .attr("viewBox", [ 0, 0, NET_WIDTH, NET_HEIGHT ])
        .attr("role", "img")
        .attr("aria-label", "Network of armed groups, linked by the conflicts between them");

    svg.append("rect")
        .attr("class", "background")
        .attr("width", NET_WIDTH)
        .attr("height", NET_HEIGHT);

    // shown while the graph is empty
    svg.append("text")
        .attr("class", "emptyHint")
        .attr("x", NET_WIDTH / 2)
        .attr("y", NET_HEIGHT / 2)
        .attr("text-anchor", "middle")
        .text("Search for a group to build the graph");

    linkLayer = svg.append("g");
    hitLayer = svg.append("g");
    nodeLayer = svg.append("g");
    // the names are above every circle and line
    nameLayer = svg.append("g").style("pointer-events", "none");

    // the network scales with the page: the names keep their size on screen, and the layout makes
    // room for their new width
    watchScreenScale(svg.node(), NET_WIDTH, NET_HEIGHT, scale => {
        netScale = scale;
        nameLayer.style("font-size", getNameSize() + "px")
            .style("stroke-width", 4 / scale + "px");
        nodeLayer.selectAll("g.node").each(d => d.labelWidth = getLabelWidth(d));
        if ( simulation.nodes().length > 0 ) {
            simulation.alpha(0.3).restart();
        }
    });

    simulation = d3.forceSimulation()
        // the link length counts the size of both circles, so two large groups do not touch
        .force("link", d3.forceLink().id(d => d.id).distance(l => 70 + l.source.r + l.target.r).strength(0.3))
        .force("charge", d3.forceManyBody().strength(-520))
        // no two groups, with their names, overlap
        .force("collide", boxCollide())
        // small groups with no link to the rest would drift away without these two
        .force("x", d3.forceX(NET_WIDTH / 2).strength(0.03))
        .force("y", d3.forceY(NET_HEIGHT / 2).strength(0.06))
        .on("tick", paintNetwork);
}

// the box of a group: the circle and its name (on the side given by getNameSide)
function getBox(d) {
    let side = getNameSide(d),
        width = 2 * d.r + d.labelWidth + 8;

    return {
        x: d.x + side * (d.labelWidth + 4) / 2,
        y: d.y,
        halfWidth: width / 2 + 3,
        halfHeight: Math.max(d.r, getNameSize() * 0.6) + 3
    };
}

// pushes apart the groups whose boxes overlap, along the axis with less overlap
function boxCollide() {
    let nodes = [];

    function force() {
        // inside the frame first, so the boxes are compared where the groups are drawn
        nodes.forEach(d => {
            d.x = Math.max(d.r + 4, Math.min(NET_WIDTH - d.r - 4, d.x));
            d.y = Math.max(d.r + 4, Math.min(NET_HEIGHT - d.r - 4, d.y));
        });
        updateGraphCentre(nodes);

        for ( let pass = 0; pass < 4; pass++ ) {
            for ( let i = 0; i < nodes.length; i++ ) {
                for ( let j = i + 1; j < nodes.length; j++ ) {
                    let a = getBox(nodes[i]),
                        b = getBox(nodes[j]),
                        dx = b.x - a.x,
                        dy = b.y - a.y,
                        overlapX = a.halfWidth + b.halfWidth - Math.abs(dx),
                        overlapY = a.halfHeight + b.halfHeight - Math.abs(dy);

                    if ( overlapX > 0 && overlapY > 0 ) {
                        if ( overlapY < overlapX ) {
                            let move = overlapY / 2 * (dy < 0 ? -1 : 1);
                            nodes[i].y -= move;
                            nodes[j].y += move;
                        } else {
                            let move = overlapX / 2 * (dx < 0 ? -1 : 1);
                            nodes[i].x -= move;
                            nodes[j].x += move;
                        }
                    }
                }
            }
        }
    }

    force.initialize = list => nodes = list;
    return force;
}

// drag a group to move it, a short click (less than 4px) selects it
let dragNode = d3.drag()
    .clickDistance(4)
    .on("start", (e, d) => {
        if ( !e.active ) {
            simulation.alphaTarget(0.3).restart();
        }
        d.fx = d.x;
        d.fy = d.y;
    })
    .on("drag", (e, d) => {
        d.fx = e.x;
        d.fy = e.y;
    })
    .on("end", (e, d) => {
        if ( !e.active ) {
            simulation.alphaTarget(0);
        }
        d.fx = null;
        d.fy = null;
    });

// rebuilds the network for the groups in the graph and the filters, keeping the positions of the groups
function updateNetwork() {
    let { nodes, links } = buildGraph();

    // with groups in the graph but none of them fighting here in these years, say that instead of asking for a group
    d3.select("#network .emptyHint")
        .text(graphGroups.length === 0 ? "Search for a group to build the graph"
            : "None of the groups in the graph fought here in these years and types")
        .style("display", nodes.length === 0 ? null : "none");

    // the link force replaces the names in source/target by the node objects
    simulation.nodes(nodes);
    simulation.force("link").links(links);

    linkLayer.selectAll("line")
        .data(links, d => d.key)
        .join(enter => enter.append("line").attr("stroke-width", 0))
            .attr("class", d => "link " + d.type)
        .transition("width").duration(transitionTime())
            .attr("stroke-width", d => d.width);

    // wide invisible lines on top of the links, so thin links are easy to hover
    hitLayer.selectAll("line")
        .data(links, d => d.key)
        .join("line")
            .attr("class", "hit")
            .on("mouseover", (e, d) => highlightLink(d))
            .on("mousemove", (e, d) => showTooltip(e, shortName(d.source.id) + " vs " + shortName(d.target.id) + ": "
                + formatNumber(d.deaths) + " deaths, " + formatNumber(d.events) + " events"))
            .on("mouseout", () => {
                hideTooltip();
                highlightLink(null);
            });

    nodeLayer.selectAll("g.node")
        .data(nodes, d => d.id)
        .join(enter => {
            let g = enter.append("g")
                .attr("class", "node selected")
                .call(dragNode)
                .on("click", (e, d) => removeGroup(d.id))
                .on("mouseover", (e, d) => highlightGroup(d.id))
                .on("mousemove", (e, d) => showTooltip(e, d.id + ": " + formatNumber(d.deaths) + " deaths in "
                    + d.conflicts + (d.conflicts === 1 ? " conflict" : " conflicts") + ". Click to take it out"))
                .on("mouseout", () => {
                    hideTooltip();
                    highlightGroup(null);
                });
            g.append("circle").attr("r", 0);
            return g;
        })
        // the colour of a group is the one of its line in the chart under the slider (grey when it is not in the chart)
        .style("--node-fill", d => compare !== null && compare.getColor(d.id) || NODE_COLOR)
        .select("circle").transition("size").duration(transitionTime())
            .attr("r", d => d.r);

    nameLayer.selectAll("text")
        .data(nodes, d => d.id)
        .join("text")
            .attr("class", "nodeName")
            .attr("dy", "0.35em")
            .text(d => shortName(d.id));

    simulation.alpha(0.8).restart();
    paintNetwork();
    applyGroupHighlight();
}

// the group under the pointer, in the network, the chart, the list of rivals or the map: it is
// highlighted in all of them (the groups it fought stay, the others fade)
let hoveredGroup = null,
    hoveredLink = null;

function highlightGroup(name) {
    hoveredGroup = name;
    hoveredLink = null;
    applyGroupHighlight();

    if ( compare !== null ) {
        compare.highlight(name);
    }
}

// the pointer is on a link: only the fights between its two groups stay (in the network, the chart and the map)
function highlightLink(link) {
    hoveredLink = link;
    hoveredGroup = null;
    applyGroupHighlight();

    if ( compare !== null ) {
        compare.highlight(link === null ? null : [ link.source.id, link.target.id ]);
    }
}

function applyGroupHighlight() {
    if ( hoveredLink !== null ) {
        let link = hoveredLink,
            pair = [ link.source.id, link.target.id ];

        linkLayer.selectAll("line")
            .classed("hot", d => d.key === link.key)
            .classed("dimmed", d => d.key !== link.key);
        nodeLayer.selectAll("g.node").classed("dimmed", d => !pair.includes(d.id));
        nameLayer.selectAll("text").classed("dimmed", d => !pair.includes(d.id));
        dotLayer.selectAll("circle")
            .style("opacity", d => d.pairs !== undefined && d.pairs.has(link.key) ? null : 0.12);
        hatchPaths.classed("dimmed", d => !d.unplaced || !d.unplaced.pairs.has(link.key));
        return;
    }

    let name = hoveredGroup;

    // the groups linked to the hovered one
    let near = new Set([ name ]);

    linkLayer.selectAll("line").each(d => {
        if ( d.source.id === name ) {
            near.add(d.target.id);
        } else if ( d.target.id === name ) {
            near.add(d.source.id);
        }
    });

    linkLayer.selectAll("line")
        .classed("hot", d => name !== null && (d.source.id === name || d.target.id === name))
        .classed("dimmed", d => name !== null && d.source.id !== name && d.target.id !== name);

    nodeLayer.selectAll("g.node").classed("dimmed", d => name !== null && !near.has(d.id));
    nameLayer.selectAll("text").classed("dimmed", d => name !== null && !near.has(d.id));

    // the places where the group fought
    dotLayer.selectAll("circle")
        .style("opacity", d => name === null || (d.groups !== undefined && d.groups.has(name)) ? null : 0.12);
    hatchPaths.classed("dimmed", d => name !== null && (!d.unplaced || !d.unplaced.groups.has(name)));
}

// moves the lines and the groups to the positions computed by the simulation
function paintNetwork() {
    nodeLayer.selectAll("g.node").each(d => {
        d.x = Math.max(d.r + 4, Math.min(NET_WIDTH - d.r - 4, d.x));
        d.y = Math.max(d.r + 4, Math.min(NET_HEIGHT - d.r - 4, d.y));
    });

    [ linkLayer, hitLayer ].forEach(layer => {
        layer.selectAll("line")
            .attr("x1", d => d.source.x)
            .attr("y1", d => d.source.y)
            .attr("x2", d => d.target.x)
            .attr("y2", d => d.target.y);
    });

    let groups = nodeLayer.selectAll("g.node")
        .attr("transform", d => "translate(" + d.x + "," + d.y + ")");

    // names on the outer side of each circle (see getNameSide)
    updateGraphCentre(nodeLayer.selectAll("g.node").data());
    nameLayer.selectAll("text")
        .attr("text-anchor", d => getNameSide(d) < 0 ? "end" : "start")
        .attr("x", d => d.x + getNameSide(d) * (d.r + 4))
        .attr("y", d => d.y);
}

// draws the map of Brazil in the corner of the network, with one circle per place where the groups of the graph fought
function drawPlaceMap() {
    let svg = d3.select("#placeMap").append("svg")
        .attr("viewBox", [ 0, 0, MAP_WIDTH, MAP_HEIGHT ])
        .attr("role", "img")
        .attr("aria-label", "Map of Brazil with the places of the selected conflict");

    projection = d3.geoMercator()
        .fitSize([ MAP_WIDTH, MAP_HEIGHT ], geoData);

    // clicking the sea (outside every state) goes back to the whole country
    svg.append("rect")
        .attr("class", "background")
        .attr("width", MAP_WIDTH)
        .attr("height", MAP_HEIGHT)
        .on("click", () => selectState(null));

    // diagonal lines in the colour of the dots: a state with deaths that have no exact place
    svg.append("defs").append("pattern")
        .attr("id", "unplacedHatch")
        .attr("width", 6)
        .attr("height", 6)
        .attr("patternUnits", "userSpaceOnUse")
        .attr("patternTransform", "rotate(45)")
        .append("line")
            .attr("x1", 0)
            .attr("y1", 0)
            .attr("x2", 0)
            .attr("y2", 6)
            .attr("stroke", PLACE_COLOR)
            .attr("stroke-width", 2);

    // the states are scaled by the zoom; the dots only move and grow a little (see getDotScale),
    // so they are not stretched like the borders
    let stateLayer = svg.append("g");
    labelLayer = svg.append("g").style("pointer-events", "none");
    dotLayer = svg.append("g");

    statePaths = stateLayer.selectAll("path")
        .data(geoData.features)
        .join("path")
            .attr("class", "outline")
            .attr("d", d3.geoPath().projection(projection))
            .on("click", (e, d) => selectState(d.id))
            .on("mousemove", (e, d) => showTooltip(e, describeUnplaced(d) + (selectedState === d.id
                ? "Click to go back to Brazil"
                : "Click to zoom into " + d.properties.name)))
            .on("mouseout", hideTooltip);

    // the hatch over the states (it lets the clicks and the pointer through to the state below)
    hatchPaths = stateLayer.append("g")
        .style("pointer-events", "none")
        .selectAll("path")
        .data(geoData.features)
        .join("path")
            .attr("class", "unplaced")
            .attr("d", d3.geoPath().projection(projection))
            .attr("fill", "url(#unplacedHatch)")
            .style("opacity", 0);

    // state codes, only on the states big enough to hold them; like the dots they are
    // not scaled by the zoom, they only move (and they are hidden once a state is selected)
    let pathMaker = d3.geoPath().projection(projection);

    labelLayer.selectAll("text")
        .data(geoData.features.filter(d => pathMaker.area(d) > 500))
        .join("text")
            .attr("class", "outlineLabel")
            .attr("dy", "0.35em")
            .text(d => d.id);
    placeLabels();

    // the map scales with the page: the codes keep their size on screen
    watchScreenScale(svg.node(), MAP_WIDTH, MAP_HEIGHT, scale => {
        mapScale = scale;
        placeLabels();
    });

    // the map is zoomed by hand too: Ctrl/⌘ + wheel (a plain wheel still scrolls the page), dragging
    // with the mouse, two fingers on a phone (one finger scrolls the page) and the + / − buttons
    mapZoom = d3.zoom()
        .scaleExtent([ 1, MAX_ZOOM * 2 ])
        .translateExtent([ [ 0, 0 ], [ MAP_WIDTH, MAP_HEIGHT ] ])
        .filter(e => e.type === "wheel" ? e.ctrlKey || e.metaKey
            : e.type.startsWith("touch") ? e.touches.length > 1
            : !e.button && e.type !== "dblclick")
        // d3 makes the wheel 10 times faster with Ctrl (it takes it for a touchpad pinch), so one
        // notch of a mouse wheel jumped 4x; here a notch is about 1.5x
        .wheelDelta(e => -e.deltaY * (e.deltaMode === 1 ? 0.1 : e.deltaMode ? 1 : 0.006))
        .on("zoom", e => {
            mapTransform = e.transform;
            stateLayer.attr("transform", mapTransform);
            // the hatch keeps the same spacing on screen at any zoom
            svg.select("#unplacedHatch").attr("patternTransform", "scale(" + 1 / mapTransform.k + ") rotate(45)");
            placeLabels();
            dotLayer.selectAll("circle")
                .attr("cx", d => placePosition(d)[0])
                .attr("cy", d => placePosition(d)[1])
                .style("transform", "scale(" + getDotScale() + ")");
            updateBackButton();
        });

    svg.call(mapZoom)
        // one finger scrolls the page, two zoom the map
        .style("touch-action", "pan-x pan-y")
        .on("wheel.hint", e => {
            if ( !e.ctrlKey && !e.metaKey ) {
                showWheelHint();
            }
        });

    // quick clicks add up: each one goes on from the scale the previous click was going to, not
    // from where its animation was when it was cut off
    let zoomGoal = null,
        zoomRun = 0;

    let zoomBy = factor => {
        let run = ++zoomRun,
            [ min, max ] = mapZoom.scaleExtent();

        zoomGoal = Math.max(min, Math.min(max, (zoomGoal ?? mapTransform.k) * factor));
        svg.transition("zoom").duration(REDUCED_MOTION ? 0 : 300)
            .call(mapZoom.scaleTo, zoomGoal)
            .on("end interrupt", () => {
                if ( run === zoomRun ) {
                    zoomGoal = null;
                }
            });
    };

    d3.select("#mapZoomIn").on("click", () => zoomBy(1.6));
    d3.select("#mapZoomOut").on("click", () => zoomBy(1 / 1.6));
}

// a plain wheel over the map scrolls the page; a short note says how to zoom instead
let wheelHintTimer = null;

function showWheelHint() {
    let hint = d3.select("#placeMap .mapWheelHint").classed("shown", true);

    clearTimeout(wheelHintTimer);
    wheelHintTimer = setTimeout(() => hint.classed("shown", false), 1500);
}

// "Back to Brazil" while a state is selected or the map is zoomed by hand
function updateBackButton() {
    d3.select("#zoomOut").style("display", selectedState === null && mapTransform.k <= 1.01 ? "none" : null);
}

// how much bigger the dots are when the map is zoomed in: they grow with the square root of the zoom,
// so they follow the map without covering each other (the size is still the deaths at every zoom level)
function getDotScale() {
    return Math.sqrt(mapTransform.k);
}

// position of a place on the screen: projected, then moved by the current zoom
function placePosition(place) {
    return mapTransform.apply(projection([ place.lon, place.lat ]));
}

// the state codes follow the zoom and grow with it like the dots (MAP_LABEL_PX on the whole
// country, at most MAP_LABEL_MAX_PX), at that size on screen
function placeLabels() {
    let size = Math.min(MAP_LABEL_MAX_PX, MAP_LABEL_PX * getDotScale()) / mapScale;

    labelLayer.selectAll("text")
        .style("font-size", size + "px")
        .style("stroke-width", 3 / mapScale + "px")
        .attr("x", d => labelPosition(d)[0])
        .attr("y", d => labelPosition(d)[1]);
}

// position of the code of a state: the centre of the state, moved by the current zoom
function labelPosition(state) {
    return mapTransform.apply(d3.geoPath().projection(projection).centroid(state));
}

// the zoom that fits the selected state in the map, or the identity for the whole country
function getStateTransform() {
    if ( selectedState === null ) {
        return d3.zoomIdentity;
    }

    let feature = geoData.features.find(d => d.id === selectedState);
    let [ [ x0, y0 ], [ x1, y1 ] ] = d3.geoPath().projection(projection).bounds(feature);
    let scale = Math.min(MAX_ZOOM, ZOOM_PADDING / Math.max((x1 - x0) / MAP_WIDTH, (y1 - y0) / MAP_HEIGHT));

    let transform = d3.zoomIdentity
        .translate(MAP_WIDTH / 2, MAP_HEIGHT / 2)
        .scale(scale)
        .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);

    // kept inside the map, like the zoom by hand, so the first drag after it does not jump
    // (a state on the coast is then a bit off the centre)
    let extent = [ [ 0, 0 ], [ MAP_WIDTH, MAP_HEIGHT ] ];

    return mapZoom.constrain()(transform, extent, mapZoom.translateExtent());
}

function zoomMap() {
    statePaths
        .classed("selected", d => d.id === selectedState)
        .classed("faded", d => selectedState !== null && d.id !== selectedState);

    labelLayer.style("display", selectedState === null ? null : "none");

    d3.select("#placeMap svg").transition("zoom")
        .duration(REDUCED_MOTION ? 0 : 750)
        .call(mapZoom.transform, getStateTransform());

    updateBackButton();
}

function updatePlaceMap() {
    let { list, places } = getPlaces(),
        unplaced = getUnplaced();

    if ( playTimer !== null ) {
        updatePlayDots();
    } else {
        updateYearDots(places);
    }

    updateHatch(unplaced.byState);
    updatePlaceLegend(places, unplaced.byState);
    updateCaption(list, places, unplaced.list);
}

// hatches the states with deaths that have no exact place (see getUnplaced)
function updateHatch(byState) {
    hatchPaths.datum(function(d) {
        d.unplaced = byState.get(d.id) || null;
        return d;
    });
    // a state with a few such deaths is hatched lightly, one with many strongly (on the same
    // fixed scale as the dots, so two selections can be compared)
    hatchPaths.transition("hatch").duration(transitionTime())
        .style("opacity", d => d.unplaced === null ? 0 : hatchOpacity(d.unplaced.deaths));
    applyGroupHighlight();
}

let hatchOpacity = d3.scaleSqrt()
    .domain([ 0, 1500 ])
    .range([ 0.12, 0.7 ])
    .clamp(true);

// the first part of the tooltip of a state: its deaths with no exact place, if any
function describeUnplaced(d) {
    if ( !d.unplaced ) {
        return "";
    }
    return d.properties.name + ": " + formatNumber(d.unplaced.deaths) + " deaths in "
        + formatNumber(d.unplaced.events) + (d.unplaced.events === 1 ? " event" : " events")
        + " with no exact place. ";
}

// while playing: a dot for every place of any year, sized by the frame of the player (see drawPlayFrame)
function updatePlayDots() {
    dotLayer.selectAll("circle")
        .data(getPlayPlaces(), d => d.key)
        .join(
            enter => enter.append("circle")
                .attr("class", "place")
                .attr("cx", d => placePosition(d)[0])
                .attr("cy", d => placePosition(d)[1])
                .attr("r", 0),
            update => update,
            exit => exit.remove())
            .on("mousemove", (e, d) => {
                let year = { deaths: 0, events: 0 };

                d3.range(startYear, endYear + 1).forEach(y => {
                    let value = d.byYear.get(y) || { deaths: 0, events: 0 };
                    year.deaths += value.deaths;
                    year.events += value.events;
                });
                showTooltip(e, d.place + ", " + d.state + ": " + formatNumber(year.deaths)
                    + " deaths in " + formatNumber(year.events) + " events (" + formatYears([ startYear, endYear ]) + ")");
            })
            .on("mouseout", hideTooltip)
            .on("click", (e, d) => {
                if ( selectedState === null ) {
                    selectState(d.stateCode);
                }
            })
            .order()
            .style("transform", "scale(" + getDotScale() + ")")
            .interrupt("size")
            .attr("fill", PLACE_COLOR);

    drawPlayFrame();
    applyGroupHighlight();
}

// sizes the dots for the current position of the player
function drawPlayFrame() {
    dotLayer.selectAll("circle").attr("r", d => playRadius(d, playPosition));
}

// the dots of the years of the slider, animated from what was there before
function updateYearDots(places) {
    dotLayer.selectAll("circle")
        .data(places, d => d.key)
        .join(
            enter => enter.append("circle")
                .attr("class", "place")
                .attr("cx", d => placePosition(d)[0])
                .attr("cy", d => placePosition(d)[1])
                .attr("r", 0)
                .attr("fill", PLACE_COLOR),
            update => update,
            exit => exit.transition("size").duration(transitionTime())
                .attr("r", 0)
                .remove())
            .on("mousemove", (e, d) => showTooltip(e, d.place + ", " + d.state + ": " + formatNumber(d.deaths)
                + " deaths in " + formatNumber(d.events) + " events (" + formatYears(d.years) + ")"))
            .on("mouseout", hideTooltip)
            // a dot of the whole-country map zooms into its state; once zoomed, it does nothing
            .on("click", (e, d) => {
                if ( selectedState === null ) {
                    selectState(d.stateCode);
                }
            })
            .order()
            .style("transform", "scale(" + getDotScale() + ")")
        .transition("size").duration(transitionTime())
            .attr("r", d => placeRadius(d.deaths))
            .attr("fill", PLACE_COLOR);

    applyGroupHighlight();
}

function updatePlaceLegend(places, byState) {
    let legend = d3.select("#placeLegend").html("");
    // no sample dots: the size has no classes, the area is the deaths. The biggest dot on the map is named instead
    let biggest = d3.greatest(places, d => d.deaths);

    legend.append("span").append("text").text("The area of a dot shows its deaths" + (biggest
        ? ", and the biggest is " + biggest.place + " (" + formatNumber(biggest.deaths) + ")"
        : ""));

    // the key of the hatch, only while a state is hatched
    if ( byState.size > 0 ) {
        let key = legend.append("span");

        // drawn with CSS: the pattern of the map is scaled by its zoom
        key.append("i").attr("class", "hatchKey");
        key.append("text").text("deaths with no exact place, only the state");
    }
}

// the text around the map: the title (which conflicts are drawn), their numbers (deaths, events,
// places, years), the deaths that cannot be drawn because they have no exact place, and the titles
// of the network and the map (the zoomed state)
function updateCaption(list, places, hidden) {
    let stateName = selectedState === null ? null : getStateName(selectedState);
    let where = stateName === null ? "" : " in " + stateName;
    let title = "Add groups to the graph to see where they fought. Click a state to zoom in.";
    let numbers = "";

    if ( graphGroups.length > 0 ) {
        // the groups that really fought here (in these years and types), not only the ones in the graph
        let active = new Set(list.flatMap(d => [ d.sideA, d.sideB ])).size;

        title = graphGroups.length === 1 ? "Add another group to see their conflicts"
            : "Conflicts between " + (graphGroups.length <= 4 ? graphGroups.map(shortName).join(", ")
                : formatNumber(active) + " groups" + where
                    + (active < graphGroups.length ? " (" + formatNumber(graphGroups.length) + " in the graph)" : ""));
    } else if ( stateName !== null ) {
        title = "Add groups to see where they fought in " + stateName;
    }

    if ( graphGroups.length > 0 ) {
        if ( list.length === 0 ) {
            numbers = "No events with an exact place in " + formatYears([ startYear, endYear ]) + ".";
        } else {
            numbers = formatNumber(d3.sum(list, d => d.deaths)) + " deaths · "
                + formatNumber(list.length) + " events · "
                + formatNumber(places.length) + " places · "
                + formatYears(d3.extent(list, d => d.year));
        }
    }

    // the deaths of these conflicts that have no exact place (state-level records): they are the hatched
    // states, and the note says how many they are, so the total of the dots is explained where it is seen
    let hiddenDeaths = d3.sum(hidden, d => d.deaths),
        shownDeaths = d3.sum(list, d => d.deaths),
        precisionText = "";

    if ( hiddenDeaths > 0 ) {
        precisionText = formatNumber(hiddenDeaths) + " of " + formatNumber(shownDeaths + hiddenDeaths)
            + " deaths have no exact place and are shown as hatched states, not as dots.";
    }
    d3.select("#captionPrecision").text(precisionText).property("hidden", precisionText === "");

    d3.select("#captionTitle").text(title).classed("hint", graphGroups.length === 0);
    d3.select("#captionNumbers").text(numbers);

    // the records left out, counted for the zoomed state only; with groups in the graph the line
    // above already says it for their conflicts
    let left = events.filter(d => !d.precise && (selectedState === null || d.stateCode === selectedState));

    d3.select("#captionNote").text(precisionText !== "" || left.length === 0 ? ""
        : formatNumber(d3.sum(left, d => d.deaths)) + " deaths" + where + " have no exact place and are not on the map.");

    d3.select("#mapTitle").text(stateName === null ? "Brazil" : stateName);
    d3.select("#networkTitle").text(stateName === null
        ? "Groups and conflicts in Brazil"
        : "Only the groups and conflicts in " + stateName);
    d3.select("#clearGraph").property("disabled", graphGroups.length === 0);
}

function formatNumber(value) {
    return d3.format(",")(value);
}

function formatYears([ first, last ]) {
    return first === last ? String(first) : first + "-" + last;
}

function updateAll() {
    updateNetwork();
    updatePlaceMap();

    if ( compare !== null ) {
        compare.update();
    }

    if ( rivals !== null ) {
        rivals.update();
    }
}


// ---------------------------------------------------------------- interaction

// the events in focus, in any year: those of the graph (all of them while it is empty),
// of the checked types, inside the zoomed state if there is one
function getFocusEvents() {
    let list = getTypeEvents();

    return graphGroups.length === 0 ? list : list.filter(inSelection);
}

// called by main.js when a conflict is clicked in View 1: the graph gets the two groups of the
// conflict, in the same years (one year: single mode; otherwise range) and with the same types,
// in the whole country
export function showConflict(conflict, first, last, types) {
    let event = events.find(d => linkKey(d.sideA, d.sideB) === conflict);

    stopPlay();
    hideTooltip();
    root.selectAll(".typeFilter input").property("checked", function() {
        return types.includes(this.value);
    });

    if ( selectedState !== null ) {
        selectedState = null;
        zoomMap();
    }

    graphGroups = event === undefined ? [] : [ event.sideA, event.sideB ];
    compare.setGroups(graphGroups, true);

    singleYear = first === last;
    updateModeSwitch();
    setYears(first, last);
}

// the graph changed: the chart under the slider compares its groups (the first few, or the ones
// with most deaths when "top" is true); the slider stays where the user put it
function graphChanged() {
    // the group or link under the pointer may be gone now (and no mouseout comes from a removed
    // node), so nothing stays highlighted
    highlightGroup(null);

    compare.setGroups(graphGroups, true);
    updateAll();
}

function addGroup(name) {
    if ( !graphGroups.includes(name) ) {
        graphGroups = [ ...graphGroups, name ];
        graphChanged();
    }
}

// a rival of the list was clicked: both groups go to the graph
function addGroups(first, second) {
    graphGroups = [ ...graphGroups, ...[ first, second ].filter((name, i, list) => !graphGroups.includes(name) && list.indexOf(name) === i) ];
    graphChanged();
}

// clicking a node takes it out of the graph
function removeGroup(name) {
    graphGroups = graphGroups.filter(d => d !== name);
    hideTooltip();
    graphChanged();
}

function clearGraph() {
    graphGroups = [];
    hideTooltip();
    graphChanged();
}

// the groups were picked in the chart: the graph gets them too (the groups the chart does not
// compare, the civilians, are not touched by the chart)
function pickGroups(names) {
    let kept = graphGroups.filter(name => names.includes(name) || !compare.canPick(name));

    graphGroups = [ ...kept, ...names.filter(name => !kept.includes(name)) ];
    updateAll();
}

// zooms into a state (or back to Brazil with null) and filters the network and the map to it;
// clicking the zoomed state again goes back, like in View 1
function selectState(stateCode) {
    selectedState = selectedState === stateCode ? null : stateCode;

    hideTooltip();
    zoomMap();

    // the slider stays where the user put it
    updateAll();
}

function getStateName(stateCode) {
    return geoData.features.find(d => d.id === stateCode).properties.name;
}

function showTooltip(e, text) {
    d3.select("#tooltip")
        .style("display", "block")
        .style("left", (e.clientX + 14) + "px")
        .style("top", (e.clientY + 14) + "px")
        .text(text);
}

function hideTooltip() {
    d3.select("#tooltip").style("display", "none");
}

function clampYear(year) {
    return Math.max(minYear, Math.min(maxYear, year));
}

function setYears(first, last) {
    startYear = clampYear(first);
    endYear = singleYear ? startYear : clampYear(last);
    updateSliders();
    updateAll();
}

// the mode buttons (One year or Period) follow the state, which also changes by itself when something is selected
function updateModeSwitch() {
    root.selectAll(".controls .modeSwitch input").property("checked", function() {
        return (this.value === "single") === singleYear;
    });
}

// moves both handles, the dark fill between them and the label.
// While a period plays, the handles move continuously (a fractional year) and the label shows
// the years the views are showing
function updateSliders() {
    let position = year => (year - minYear) / (maxYear - minYear);
    let playing = playPosition !== null;
    // while a period plays, the handles and the dropdowns keep saying the period and a round marker
    // goes along it; the views show the year being played
    let shownFirst = playPeriod !== null ? playPeriod[0] : startYear,
        shownLast = playPeriod !== null ? playPeriod[1] : endYear;
    let first = playing && playPeriod === null ? playPosition : shownFirst,
        last = playing && playPeriod === null ? playPosition + playWidth : shownLast;
    let p0 = position(first),
        p1 = position(last);

    d3.select("#startSlider").property("value", first);
    d3.select("#endSlider").property("value", last).style("display", singleYear ? "none" : null);

    // the centre of a 20px handle goes from 10px to (width - 10px)
    root.select(".rangeFill")
        .style("display", singleYear ? "none" : null)
        .style("left", "calc(10px + (100% - 20px) * " + p0 + ")")
        .style("width", "calc((100% - 20px) * " + (p1 - p0) + ")");

    // when the handles meet at the end, the first one goes on top so it can still be dragged back
    d3.select("#startSlider").style("z-index", startYear === maxYear ? 2 : null);

    showYearSelects(root, shownFirst, shownLast, singleYear ? null : "to");

    root.select(".playHead")
        .attr("hidden", playing && playPeriod !== null ? null : "")
        .style("left", "calc(10px + (100% - 20px) * " + (playing ? (playPosition - minYear) / (maxYear - minYear) : 0) + ")");
    root.select(".yearRange").classed("oneHandle", singleYear);

    updateModeSwitch();
}

// also used by main.js, when the view is hidden
export function stopPlay() {
    if ( playTimer !== null ) {
        playTimer.stop();
        playTimer = null;
        playPosition = null;
        playPeriod = null;
        // back to whole years (only after playing: doing it on every call would undo
        // the user's drag before the slider is read)
        playWidth = 0;
        d3.selectAll("#startSlider, #endSlider").attr("step", 1);
        // the dots go back to the places of the year (a dot paused halfway settles on its year)
        updatePlaceMap();
        // a paused range says so in the label
        updateSliders();
    }
    root.select(".playButton").text("Play");
}

// the handle moves continuously and the views change at each whole year (when the handle is
// nearest to it); the dots grow and shrink in between. In Single mode it plays from the year
// to the last year; in Range mode the period keeps its width and slides to the right, like a
// window over the years
function togglePlay() {
    if ( playTimer !== null ) {
        stopPlay();
        return;
    }

    // a range of one year plays like Single mode
    if ( !singleYear && startYear === endYear ) {
        singleYear = true;
    }

    let width = 0,
        first = startYear,
        last = maxYear;

    if ( !singleYear ) {
        // the years of the period one after the other, from its first year to its last; the period
        // comes back when it ends
        playPeriod = [ startYear, endYear ];
        last = endYear;
    } else if ( first >= last ) {
        // at the end: from the start again
        first = minYear;
    }

    d3.selectAll("#startSlider, #endSlider").attr("step", "any");

    root.select(".playButton").text("Pause");
    playWidth = width;
    playPosition = first;
    playTimer = d3.timer(elapsed => {
        playPosition = Math.min(last, first + elapsed / PLAY_SPEED);

        let year = Math.round(playPosition);

        if ( year !== startYear ) {
            setYears(year, year + width);
        }
        updateSliders();
        drawPlayFrame();

        if ( playPosition >= last ) {
            let period = playPeriod;

            stopPlay();

            // the last year stays for a moment, then the period comes back (unless the user already did something)
            if ( period !== null ) {
                d3.timeout(() => {
                    if ( playTimer === null && startYear === period[1] && endYear === period[1] ) {
                        setYears(period[0], period[1]);
                    }
                }, PLAY_SPEED);
            }
        }
    });

    // the views start on the first window
    setYears(first, first + width);
}

function setupControls() {
    d3.selectAll("#startSlider, #endSlider")
        .attr("min", minYear)
        .attr("max", maxYear);

    d3.select("#startSlider").on("input", function() {
        // read the dragged year first: it can be fractional while playing
        let year = Math.round(+this.value);
        stopPlay();
        setYears(singleYear ? year : Math.min(year, endYear), endYear);
        this.value = startYear;
    });

    d3.select("#endSlider").on("input", function() {
        stopPlay();
        setYears(startYear, Math.max(+this.value, startYear));
        this.value = endYear;
    });

    root.select(".minYear").text(minYear);
    root.select(".maxYear").text(maxYear);
    enableTrackClick(root.select(".yearRange").node(), minYear, maxYear);

    fillYearSelects(root, minYear, maxYear);
    onYearSelect(root, (first, last) => {
        stopPlay();
        setYears(first, last);
    });

    root.selectAll(".controls .modeSwitch input").on("change", function() {
        stopPlay();
        singleYear = this.value === "single";

        if ( singleYear ) {
            setYears(startYear, startYear);
        } else {
            // back to a range: the years of what is in focus, or all the years
            let years = getFocusEvents().map(d => d.year);
            setYears(d3.min(years) || minYear, d3.max(years) || maxYear);
        }
    });

    root.select(".playButton").on("click", togglePlay);
    d3.select("#zoomOut").on("click", () => selectState(null));
    d3.select("#clearGraph").on("click", clearGraph);
    root.selectAll(".typeFilter input").on("change", updateAll);
}

// ---------------------------------------------------------------- search

// the box above the network: the groups that are not in the graph yet, the ones with more events
// first (all of them when the box is empty); a click or Enter adds the group to the graph
function setupSearch() {
    let eventsByGroup = new Map();

    events.forEach(d => {
        [ d.sideA, d.sideB ].forEach(name => eventsByGroup.set(name, (eventsByGroup.get(name) || 0) + 1));
    });

    createGroupSearch(root.select("#netArea .groupSearch"), {
        getGroups: () => Array.from(eventsByGroup, ([ name, count ]) => ({ name, events: count }))
            .filter(d => !graphGroups.includes(d.name)),
        onChoose: addGroup,
        keepChoice: false,
        shortName,
        formatNumber
    });
}

// draws the network and the map, wires the controls and creates the two charts of the view
// (who a group fought, and the comparison over time), then opens with the overview groups
function setupVis() {
    [ minYear, maxYear ] = d3.extent(events, d => d.year);
    startYear = minYear;
    endYear = maxYear;

    drawNetwork();
    drawPlaceMap();
    setupControls();
    setupSearch();

    // who a group fought, in the years of the slider
    rivals = createRivals(root, {
        getTypeEvents: getTypeEvents,
        getVisibleEvents: getVisibleEvents,
        getGraphGroups: () => graphGroups,
        onPick: addGroups,
        onHover: highlightGroup,
        shortName: shortName,
        formatNumber: formatNumber
    });

    // the chart under the slider: the groups, the events of the checked types in the zoomed state,
    // and the years of the slider (what the rest of the view uses)
    compare = createCompare(root, {
        getAllEvents: () => events,
        getEvents: getTypeEvents,
        getPeriod: () => [ minYear, maxYear ],
        getYears: () => ({ first: startYear, last: endYear, single: singleYear }),
        onPick: pickGroups,
        onHover: highlightGroup,
        getDataKey: () => getCheckedTypes().join() + "|" + selectedState,
        getScope: () => selectedState === null ? "" : getStateName(selectedState),
        shortName: shortName
    });
    zoomMap();

    // starts with the overview groups (the ones in the data) in the graph, in all the years
    graphGroups = START_GROUPS.filter(name => events.some(d => d.sideA === name || d.sideB === name));
    compare.setGroups(graphGroups, true);
    if ( graphGroups.includes(START_RIVAL) ) {
        rivals.choose(START_RIVAL);
    }

    updateAll();
    updateSliders();

    // the first layout is computed before it is shown, so the page does not open with
    // every group flying into place; later changes are animated
    simulation.stop();
    simulation.tick(300);
    paintNetwork();
    simulation.restart();
}
