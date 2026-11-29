// View 2: who a group fought. Pick a group and the groups it fought are listed, with the most deaths
// (or events) first, with a bar for the conflicts between them in the years of the slider.
// A click on a rival adds both groups to the graph.
// Libraries: d3 v7 (global object d3), loaded in explore.html.

import { createGroupSearch } from "./groupsearch.js";

let BAR_COLOR = "#c4372b",
    BAR_IN_GRAPH = "#6e120c";

// source: what View 2 knows
//   getTypeEvents()     the events of the checked types (in the zoomed state), in any year
//   getVisibleEvents()  the same, inside the years of the slider
//   getGraphGroups()    the groups in the graph
//   onPick(a, b)        a rival was clicked: both groups go to the graph
//   onHover(name)       the pointer is on a rival (null when it leaves): the group is highlighted
//   shortName(name), formatNumber
export function createRivals(root, source) {
    let section = root.select(".rivalsArea"),
        list = section.select(".rivalList"),
        note = section.select(".rivalNote"),
        more = section.select(".rivalMore"),
        sortBy = "deaths",
        group = "";

    // the same search box as above the graph: the group chosen there has its rivals listed
    // (the list is already on screen, the page does not move)
    let search = createGroupSearch(section.select(".groupSearch"), {
        getGroups: () => Array.from(getCounts(), ([ name, count ]) => ({ name, events: count })),
        onChoose: name => {
            group = name;
            update();
            list.node().scrollTop = 0;
        },
        keepChoice: true,
        shortName: source.shortName,
        formatNumber: source.formatNumber
    });

    // the order of the list: most deaths or most events first (the bars follow)
    section.selectAll("input[name='rivalSort']").on("change", function() {
        sortBy = this.value;
        update();
        list.node().scrollTop = 0;
    });

    list.on("scroll", updateMore);

    // the groups with events of the checked types, with their number of events
    function getCounts() {
        let counts = new Map();

        source.getTypeEvents().forEach(d => {
            [ d.sideA, d.sideB ].forEach(name => counts.set(name, (counts.get(name) || 0) + 1));
        });
        return counts;
    }

    // the list of the rivals of the chosen group, in the years of the slider: one row each, with a bar
    // for its deaths or events (the order chosen), the total in text, and the ones in the graph marked
    function update() {
        // a group that has no events with these filters cannot stay chosen
        if ( group !== "" && !getCounts().has(group) ) {
            group = "";
            search.show(null);
        }

        let rows = [];

        if ( group !== "" ) {
            let byRival = d3.rollups(
                source.getVisibleEvents().filter(d => d.sideA === group || d.sideB === group),
                events => ({ deaths: d3.sum(events, d => d.deaths), events: events.length }),
                d => d.sideA === group ? d.sideB : d.sideA);

            let other = sortBy === "deaths" ? "events" : "deaths";

            rows = byRival.map(([ name, value ]) => ({ name, deaths: value.deaths, events: value.events }))
                .sort((a, b) => d3.descending(a[sortBy], b[sortBy]) || d3.descending(a[other], b[other]) || d3.ascending(a.name, b.name));
        }

        let max = d3.max(rows, d => d[sortBy]) || 1,
            inGraph = new Set(source.getGraphGroups());

        // the answer to "who did it fight most" is in the note, so it is seen without the list
        note.text(group === "" ? ""
            : rows.length === 0 ? source.shortName(group) + " has no conflicts in these years."
            : source.shortName(group) + " fought " + rows.length + (rows.length === 1 ? " group" : " groups")
                + " in these years, and its conflict with " + source.shortName(rows[0].name) + " had the most " + sortBy
                + " (" + source.formatNumber(rows[0][sortBy]) + "). Click a row to add both groups to the graph.");

        let items = list.selectAll("button.rival")
            .data(rows, d => d.name)
            .join(enter => {
                let item = enter.append("button").attr("type", "button").attr("class", "rival");

                item.append("span").attr("class", "rivalName");
                item.append("span").attr("class", "rivalBar").append("i");
                item.append("span").attr("class", "rivalValue");
                return item;
            })
            .order()
            .on("click", (e, d) => source.onPick(group, d.name))
            .on("mouseenter", (e, d) => source.onHover(d.name))
            .on("mouseleave", () => source.onHover(null));

        items.classed("inGraph", d => inGraph.has(d.name));
        items.select(".rivalName").text(d => source.shortName(d.name));
        items.select(".rivalBar i")
            .style("width", d => Math.max(2, d[sortBy] / max * 100) + "%")
            .style("background", d => inGraph.has(d.name) ? BAR_IN_GRAPH : BAR_COLOR);
        items.select(".rivalValue").text(d => source.formatNumber(d.deaths) + " deaths · " + source.formatNumber(d.events) + " events");
        items.attr("aria-label", d => source.shortName(group) + " vs " + source.shortName(d.name) + ": "
            + source.formatNumber(d.deaths) + " deaths, " + source.formatNumber(d.events) + " events. Add both to the graph");

        updateMore();
    }

    // "12 more ↓" at the bottom of the box while some rows are below it
    function updateMore() {
        let box = list.node().getBoundingClientRect(),
            below = list.selectAll("button.rival").nodes()
                .filter(row => row.getBoundingClientRect().bottom > box.bottom + 1).length;

        more.property("hidden", below === 0).text(below + " more ↓");
    }

    // chooses a group from the code (the view opens with one), as if it was picked in the box
    function choose(name) {
        group = name;
        search.show(name);
        update();
    }

    return { update, choose };
}
