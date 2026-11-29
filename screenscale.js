// Shared by the two views: the SVGs scale with their box (viewBox), so a font size written in SVG
// units shrinks with the chart (10 units were about 6px on screen). These helpers give the scale of
// an SVG on screen, so the labels can be sized in screen pixels and stay readable on any screen.
// Libraries: none.

// how many screen pixels one unit of the SVG takes (0 while its view is hidden);
// the viewBox keeps its proportions (meet), so the smaller of the two ratios is the one used
export function getScreenScale(svg, width, height) {
    let box = svg.getBoundingClientRect();

    return Math.min(box.width / width, box.height / height);
}

// calls onResize(scale) when the SVG is first shown and every time it changes size
// (the window is resized, or the view of the SVG is shown again)
export function watchScreenScale(svg, width, height, onResize) {
    new ResizeObserver(() => {
        let scale = getScreenScale(svg, width, height);

        if ( scale > 0 ) {
            onResize(scale);
        }
    }).observe(svg);
}
