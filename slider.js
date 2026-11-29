// Shared by the two views: a click on the track of the year slider moves the nearest handle there.
// (With two handles the inputs are on top of each other and only the handles take the mouse, so
// a click on the track lands on the track itself; with one handle the input already handles it.)
// Libraries: d3 v7 (global object d3), loaded in explore.html.

export function enableTrackClick(range, minYear, maxYear) {
    d3.select(range).on("pointerdown", e => {
        // a press on a handle is dragged by the browser as usual
        if ( e.target.tagName === "INPUT" ) {
            return;
        }

        // the centre of a 20px handle goes from 10px to (width - 10px)
        let box = range.getBoundingClientRect();
        let year = Math.round(minYear + (e.clientX - box.left - 10) / (box.width - 20) * (maxYear - minYear));

        year = Math.max(minYear, Math.min(maxYear, year));

        // the handles in use: the ones that are not hidden
        let handles = d3.select(range).selectAll("input").nodes()
            .filter(d => !d.hidden && getComputedStyle(d).display !== "none");

        // the nearest handle; if two are at the same distance (they are on the same year) the
        // one on the side of the click, so both can be pulled apart
        let nearest = handles.reduce((best, d) => {
            let distance = Math.abs(+d.value - year),
                bestDistance = Math.abs(+best.value - year);

            return distance < bestDistance || (distance === bestDistance && year > +d.value) ? d : best;
        });

        // the view listens to "input" events, as when the handle is dragged
        nearest.value = year;
        d3.select(nearest).dispatch("input", { bubbles: true });
    });
}

// The year dropdowns next to the slider (both views): one for the year, and a second one, after
// "to" or "vs", when two years are chosen. They show the same years as the handles.
export function fillYearSelects(controls, minYear, maxYear) {
    controls.selectAll(".yearLabel select")
        .selectAll("option")
        .data(d3.range(minYear, maxYear + 1))
        .join("option")
            .attr("value", d => d)
            .text(d => d);
}

// separator: "to" (a period), "vs" (two compared years) or null (one year: the second one is hidden)
export function showYearSelects(controls, first, last, separator) {
    controls.select(".yearFrom")
        .property("value", first)
        .attr("aria-label", separator ? "First year" : "Year");
    controls.select(".yearTo")
        .property("value", last)
        .style("display", separator ? null : "none");
    controls.select(".yearSep")
        .text(separator || "")
        .style("display", separator ? null : "none");
}

// a change in a dropdown gives the two years to show, the first never after the last: the
// dropdown that was not changed moves along when needed
export function onYearSelect(controls, callback) {
    let from = controls.select(".yearFrom").node(),
        to = controls.select(".yearTo").node();

    controls.selectAll(".yearLabel select").on("change", function() {
        let first = +from.value,
            last = +to.value;

        if ( this === to ) {
            first = Math.min(first, last);
        } else {
            last = Math.max(first, last);
        }
        callback(first, last);
    });
}
