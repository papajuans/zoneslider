# ZoneSlider

An elegant, interactive timezone timeline visualization tool. Instead of dropdowns or raw text, cities are plotted along a timeline representing their relative local times. 

Dragging the timeline allows you to quickly run what-if scenarios (e.g., "If it is 9:00 AM in New York, what time is it in London?"). Hovering over a city dynamically computes relative time differences for all other active locations.

---

## 🚀 Architecture & Technical Stack

The application has been simplified into a **100% client-side, serverless web application** with zero runtime package dependencies and no build steps.

1. **Client-Side Timezones:** Calculations for UTC offsets, local times, and Daylight Savings Time (DST) transitions are performed natively in the browser using the `Intl.DateTimeFormat` and `Date` APIs (see [timezone-util.js](file:///Users/ryan/dev/local/zoneslider/public/js/timezone-util.js)).
2. **Instant Local Search:** Over 22,000 cities from the Geonames dataset are compiled into a pre-sorted, lightweight static JSON file (`public/cities.json`, ~820KB). Search autocomplete queries this list instantly in memory on the client side, avoiding server-side database roundtrips.
3. **Declarative SVG Rendering:** The timeline grids, day headers, hour ticks, and city markers are rendered using modern Vanilla JS and native SVG elements (see [app.js](file:///Users/ryan/dev/local/zoneslider/public/js/app.js)).
4. **Sleek Custom UI:** Visuals are built using a premium dark-themed custom CSS design featuring glassmorphism cards, neon glowing accents, and Outfit/Inter typography.

---

## 🛠️ How to Run Locally

Since the application consists entirely of static assets, you do not need Ruby, SQLite, Node.js, Grunt, or Browserify to run it. 

You can serve the `public/` directory with any basic static file server:

### Option A: Using Python (Built-in on macOS/Linux)
Open a terminal in the root directory and run:
```bash
python3 -m http.server --directory public 8000
```
Then visit `http://localhost:8000` in your browser.

### Option B: Using VS Code Live Server
Right-click on `public/index.html` and choose **"Open with Live Server"**.

---

## 📦 Deployment

Deploying is as simple as hosting the contents of the `public/` folder on any static provider (completely free):
* **GitHub Pages** (Point source to `/public`)
* **Vercel / Netlify** (Set build command to "none" and publish directory to `public`)
