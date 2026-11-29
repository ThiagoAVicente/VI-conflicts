// Shared by the group lists of View 2: finding and sorting names.

// lower case and without accents, so "ceara" finds "Ceará"
export function simplify(text) {
    return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// alphabetical order, ignoring case and accents
export function byName(a, b) {
    return a.localeCompare(b, "pt", { sensitivity: "base" });
}
