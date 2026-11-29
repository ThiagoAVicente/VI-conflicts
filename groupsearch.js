// The search box for a group, used twice in View 2: to add groups to the graph and to choose the
// group of "Who a group fought". Typing lists the groups whose name has the text (without accents
// or case), the ones with most events first; arrows and Enter, or a click, choose one.
// Libraries: d3 v7 (global object d3), loaded in explore.html.

import { simplify } from "./text.js";

let MAX_RESULTS = 8;

// box: the .groupSearch element, with an input and a ul.searchResults
// options:
//   getGroups()     the groups that can be found: [ { name, events } ]
//   onChoose(name)  a group was chosen
//   keepChoice      true: the chosen name stays in the box and the list closes (one group is chosen);
//                   false: the box is emptied and stays open, to add the next group
//   shortName(name), formatNumber
export function createGroupSearch(box, options) {
    let input = box.select("input"),
        list = box.select(".searchResults"),
        active = -1,
        matches = [],
        // with keepChoice: the chosen group, and whether its name is what the box shows (it is not
        // a search until something is typed)
        chosen = null,
        showingChoice = false;

    function close() {
        // with keepChoice, text typed but not chosen goes away: the box shows the chosen group again
        if ( options.keepChoice && !showingChoice ) {
            show(chosen);
        }
        list.property("hidden", true);
        input.attr("aria-expanded", "false");
        active = -1;
    }

    function choose(name) {
        options.onChoose(name);

        if ( options.keepChoice ) {
            show(name);
            close();
            input.node().blur();
        } else {
            input.property("value", "");
            showMatches();
        }
    }

    // writes a chosen group in the box (null empties it)
    function show(name) {
        chosen = name;
        input.property("value", name === null ? "" : options.shortName(name));
        showingChoice = name !== null;
    }

    function showMatches() {
        let query = showingChoice ? "" : simplify(input.property("value").trim());

        matches = options.getGroups()
            .filter(d => simplify(d.name + " " + options.shortName(d.name)).includes(query))
            .sort((a, b) => d3.descending(a.events, b.events) || d3.ascending(a.name, b.name))
            .slice(0, MAX_RESULTS);
        active = matches.length > 0 ? 0 : -1;
        draw();
    }

    function draw() {
        list.selectAll("li:not(.none)")
            .data(matches, d => d.name)
            .join("li")
                .attr("role", "option")
                .classed("active", (d, i) => i === active)
                .text(d => options.shortName(d.name) + (options.shortName(d.name) !== d.name ? " (" + d.name + ")" : "")
                    + " · " + options.formatNumber(d.events) + " events")
                .on("mousedown", (e, d) => {
                    // before the input loses the focus
                    e.preventDefault();
                    choose(d.name);
                });

        let empty = !showingChoice && input.property("value").trim() !== "" && matches.length === 0;

        list.selectAll("li.none")
            .data(empty ? [ 1 ] : [])
            .join("li")
                .attr("class", "none")
                .text("No group with that name");

        list.property("hidden", matches.length === 0 && !empty);
        input.attr("aria-expanded", String(matches.length > 0));
    }

    input.on("input", () => {
            showingChoice = false;
            showMatches();
        })
        .on("focus", () => {
            // the chosen name is selected, so typing replaces it
            if ( showingChoice ) {
                input.node().select();
            }
            showMatches();
        })
        .on("blur", close)
        .on("keydown", e => {
            if ( e.key === "ArrowDown" || e.key === "ArrowUp" ) {
                e.preventDefault();
                if ( matches.length > 0 ) {
                    active = (active + (e.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
                    draw();
                }
            } else if ( e.key === "Enter" && active >= 0 ) {
                choose(matches[active].name);
            } else if ( e.key === "Escape" ) {
                // a search field empties itself on Escape: here the box decides what it shows
                e.preventDefault();
                if ( !options.keepChoice ) {
                    input.property("value", "");
                }
                close();
                input.node().blur();
            }
        });

    return { show };
}
