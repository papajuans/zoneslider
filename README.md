# Hours Apart

A beautiful, interactive, and highly precise world clock and timezone synchronization tool designed to help remote teams coordinate meeting times effortlessly.

## 🚀 Features

- **Interactive Time Travel Film Strip**: Click and drag horizontally to move forward or backward in time, immediately synchronizing the timeline across all tracked cities.
- **Dynamic Local Visualizations**: Easily differentiate between Business Hours (9:00 AM - 5:00 PM local time) and Off Hours at a glance.
- **No-Clipping Timeline**: Spaciously padded, horizontally scrollable layout ensuring that all city times, weekdays, and dates are fully visible with zero truncation.
- **Perfect Vertical Spacing**: Generous vertical lanes preventing any overlapping of location pins, with beautiful alignment lines stretching down from the hourly timeline.
- **Copy/Pastable Time Summary**: A structured, live-updating text summary box. Simply click and copy a perfectly formatted schedule of times to share with your teammates on Slack, Discord, or Email:
  ```text
  San Francisco - 17:43
  New York - 20:43
  London - 01:43 (Sun 10)
  ```
- **12/24-Hour Toggle**: Switch every displayed time between 12-hour and 24-hour formats.
- **Dark Mode**: Follows your system theme by default, with a toggle that remembers your choice.
- **Current Location Highlight**: The tracked city in your browser's timezone is marked "You".
- **Custom Location Addition**: Auto-suggest and search standard cities instantly, or add custom pins using IANA timezones of your choice.

## 🛠️ Tech Stack

- **React 19 & TypeScript**: Solid, type-safe frontend foundation.
- **Vite**: Rapid, lightweight local and production building.
- **Tailwind CSS**: Modern utility styling with a clean slate color scheme.
- **Lucide React**: Crisp, modern icon pairings.

## 📖 How to Run

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Dev Server**:
   ```bash
   npm run dev
   ```

3. **Build for Production**:
   ```bash
   npm run build
   ```
