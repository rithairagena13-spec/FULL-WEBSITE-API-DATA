🌍 World Explorer
A complete, responsive country exploration website built as a JavaScript Capstone project.
What it does
World Explorer pulls live data from the REST Countries API and lets you:
Browse all 195 countries in a responsive grid
Search by country name, capital, or ISO code (debounced)
Filter by region (Africa, Americas, Asia, Europe, Oceania)
Sort by name, population, or area
View details — click any card for a modal with stats, languages, currencies, timezones, borders, and global share charts
Navigate borders — click a bordering country inside a detail modal to jump to it
Save favorites — star countries to your in-memory favorites list
See global stats — animated hero bar shows total countries, languages, world population, and regions (computed with reduce)
Which API
REST Countries v3.1 — https://restcountries.com/v3.1
No API key required. Returns JSON.
JavaScript concepts demonstrated
Requirement
Where
fetch + async/await
js/api.js → fetchJSON, fetchAllCountries, fetchCountryWithBorders
response.ok check
js/api.js → fetchJSON
Multiple views (grid + detail)
Grid in #countries-grid, detail in modal
Search + filter + sort
js/main.js → applyFilters() using .filter(), .sort()
Object transformation
js/api.js → transformCountry() with destructuring + optional chaining
ES Modules
import/export across api.js, render.js, main.js
Promise.all
js/api.js → fetchCountryWithBorders() fetches borders in parallel
Loading / error / empty states
js/main.js → showState()
Debounce
js/main.js → debounce() on search input
Favorites
In-memory Set, toggled per card and modal
reduce stat summary
js/api.js → computeGlobalStats()
Pagination
js/render.js → renderPagination()
Project structure
world-explorer/
├─ index.html
├─ css/
│  └─ style.css
└─ js/
   ├─ api.js       # fetch logic, transformations, Promise.all, reduce stats
   ├─ render.js    # DOM builders, card/modal/pagination renderers, toast
   └─ main.js      # state, events, debounce, filtering, wiring
How to run locally
No build step needed — it's vanilla JS with ES modules.
# Clone the repo
git clone https://github.com/YOUR_USERNAME/world-explorer.git
cd world-explorer

# Serve locally (ES modules require a server, not file://)
npx serve .
# or
python3 -m http.server 8080
Open http://localhost:8080 in your browser.
Deploy to Netlify
Drag and drop the world-explorer/ folder onto netlify.com/drop
Copy the generated URL
Submit that URL with your repo link in the course form
Deploy to GitHub Pages
Push to a public repo
Go to Settings → Pages → Source: Deploy from branch → main / root
Your site will be live at https://YOUR_USERNAME.github.io/world-explorer/