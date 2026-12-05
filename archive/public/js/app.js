import { getTimezoneOffset, formatLocalTime, formatLocalDate, isTimezoneInDst } from './timezone-util.js';

// Configuration constants
const TIMELINE_Y = 50;      // Y start position of the timeline track
const TIMELINE_HEIGHT = 70; // Height of the timeline track
const CARD_WIDTH = 210;     // Width of a city card (increased for legibility)
const CARD_HEIGHT = 64;     // Height of a city card (increased for legibility)

// Application State
let activeCities = [];
let scrollOffsetSeconds = 0;
let timeFormat = 'ampm';
let hoveredCityIndex = null;
let isDragging = false;
let dragStartX = 0;
let dragStartScrollOffset = 0;
let citiesDatabase = [];
let currentMsPerPixel = (3600 * 1000) / 45; // Dynamically updated during render

// Initialize Elements
const svg = document.getElementById('zoneslider-svg');
const searchInput = document.getElementById('city-search');
const suggestionsList = document.getElementById('search-suggestions');

/**
 * Load cities data from the server once at startup
 */
async function loadCitiesDatabase() {
  try {
    const response = await fetch('cities.json');
    citiesDatabase = await response.json();
  } catch (e) {
    console.error('Failed to load cities database:', e);
  }
}

/**
 * Save active cities list to localStorage
 */
function saveCitiesToStorage() {
  localStorage.setItem('zoneslider_cities', JSON.stringify(activeCities));
}

/**
 * Load active cities list from localStorage or load defaults
 */
function loadCitiesFromStorage() {
  // Always force-load the full timezone test suite for testing purposes
  activeCities = [
    { name: "Baker Island", country: "UM", timezone: "Etc/GMT+12" }, // UTC -12
    { name: "Pago Pago", country: "AS", timezone: "Pacific/Pago_Pago" }, // UTC -11
    { name: "Honolulu", country: "US", timezone: "Pacific/Honolulu" }, // UTC -10
    { name: "Anchorage", country: "US", timezone: "America/Anchorage" }, // UTC -9
    { name: "Los Angeles", country: "US", timezone: "America/Los_Angeles" }, // UTC -8
    { name: "Denver", country: "US", timezone: "America/Denver" }, // UTC -7
    { name: "Chicago", country: "US", timezone: "America/Chicago" }, // UTC -6
    { name: "New York City", country: "US", timezone: "America/New_York" }, // UTC -5
    { name: "Santiago", country: "CL", timezone: "America/Santiago" }, // UTC -4
    { name: "Buenos Aires", country: "AR", timezone: "America/Argentina/Buenos_Aires" }, // UTC -3
    { name: "Fernando de Noronha", country: "BR", timezone: "America/Noronha" }, // UTC -2
    { name: "Ponta Delgada", country: "PT", timezone: "Atlantic/Azores" }, // UTC -1
    { name: "London", country: "GB", timezone: "Europe/London" }, // UTC +0
    { name: "Paris", country: "FR", timezone: "Europe/Paris" }, // UTC +1
    { name: "Cairo", country: "EG", timezone: "Africa/Cairo" }, // UTC +2
    { name: "Moscow", country: "RU", timezone: "Europe/Moscow" }, // UTC +3
    { name: "Tehran", country: "IR", timezone: "Asia/Tehran" }, // UTC +3.5
    { name: "Dubai", country: "AE", timezone: "Asia/Dubai" }, // UTC +4
    { name: "Kabul", country: "AF", timezone: "Asia/Kabul" }, // UTC +4.5
    { name: "Karachi", country: "PK", timezone: "Asia/Karachi" }, // UTC +5
    { name: "Kolkata", country: "IN", timezone: "Asia/Kolkata" }, // UTC +5.5
    { name: "Kathmandu", country: "NP", timezone: "Asia/Kathmandu" }, // UTC +5.75
    { name: "Dhaka", country: "BD", timezone: "Asia/Dhaka" }, // UTC +6
    { name: "Yangon", country: "MM", timezone: "Asia/Yangon" }, // UTC +6.5
    { name: "Bangkok", country: "TH", timezone: "Asia/Bangkok" }, // UTC +7
    { name: "Singapore", country: "SG", timezone: "Asia/Singapore" }, // UTC +8
    { name: "Tokyo", country: "JP", timezone: "Asia/Tokyo" }, // UTC +9
    { name: "Adelaide", country: "AU", timezone: "Australia/Adelaide" }, // UTC +9.5
    { name: "Sydney", country: "AU", timezone: "Australia/Sydney" }, // UTC +10
    { name: "Lord Howe Island", country: "AU", timezone: "Australia/Lord_Howe" }, // UTC +10.5
    { name: "Noumea", country: "NC", timezone: "Pacific/Noumea" }, // UTC +11
    { name: "Auckland", country: "NZ", timezone: "Pacific/Auckland" }, // UTC +12
    { name: "Chatham Islands", country: "NZ", timezone: "Pacific/Chatham" }, // UTC +12.75
    { name: "Apia", country: "WS", timezone: "Pacific/Apia" }, // UTC +13
    { name: "Kiritimati", country: "KI", timezone: "Pacific/Kiritimati" } // UTC +14
  ];
  saveCitiesToStorage();
}

/**
 * Calculate the horizontal coordinates and draw the SVG contents
 */
function render() {
  const width = svg.clientWidth || window.innerWidth;
  const centerX = width / 2;

  // The UTC time represented at the screen center (x = centerX)
  const centerUtcTime = new Date(Date.now() + scrollOffsetSeconds * 1000);

  // 1. Calculate dynamic scale and average offset to fit all cities on screen, showing 50 hours by default
  let pixelsPerHour = Math.max(16, width / 50); // Default scale displays exactly 50 hours in viewport
  let averageOffset = 0;   // Default baseline offset (UTC, in minutes)

  if (activeCities.length > 0) {
    const offsets = activeCities.map(city => getTimezoneOffset(city.timezone, centerUtcTime));
    const minOffset = Math.min(...offsets);
    const maxOffset = Math.max(...offsets);
    averageOffset = (minOffset + maxOffset) / 2;

    const spanMinutes = maxOffset - minOffset;
    if (spanMinutes > 0) {
      const availableWidth = width - CARD_WIDTH - 60; // Leave safety margin for card widths
      const defaultSpanPixels = spanMinutes * (pixelsPerHour / 60);
      if (defaultSpanPixels > availableWidth) {
        // Zoom out dynamically to fit all cities on screen
        pixelsPerHour = (availableWidth / spanMinutes) * 60;
        // Keep it at a reasonable minimum to maintain timeline tick readability
        if (pixelsPerHour < 15) pixelsPerHour = 15;
      }
    }
  }

  const msPerPixel = (3600 * 1000) / pixelsPerHour;
  currentMsPerPixel = msPerPixel; // Update global state for drag handlers

  let svgHtml = '';

  // 2. Draw Timeline Dayboxes (dynamic covering to ensure at least 72 hours of timeline is pre-rendered)
  const leftTime = centerUtcTime.getTime() + averageOffset * 60 * 1000 - centerX * msPerPixel;
  const rightTime = centerUtcTime.getTime() + averageOffset * 60 * 1000 + (width - centerX) * msPerPixel;
  
  // Pad with 36 hours of timeline on each side (total 72 hours pre-rendered buffer)
  const paddingMs = 36 * 3600 * 1000;
  const startDay = new Date(leftTime - paddingMs);
  startDay.setUTCHours(0, 0, 0, 0);
  const endDay = new Date(rightTime + paddingMs);
  endDay.setUTCHours(0, 0, 0, 0);

  for (let dayMs = startDay.getTime(); dayMs <= endDay.getTime(); dayMs += 24 * 3600 * 1000) {
    const dayDate = new Date(dayMs);
    // Draw daybox offset by the averageOffset
    const dayX = centerX + (dayDate.getTime() - (centerUtcTime.getTime() + averageOffset * 60 * 1000)) / msPerPixel;
    const dayWidth = 24 * pixelsPerHour;

    // Draw Day Box Background
    const isWeekend = dayDate.getUTCDay() === 0 || dayDate.getUTCDay() === 6;
    const bgClass = isWeekend ? 'timeline-day-weekend' : 'timeline-day-weekday';
    
    svgHtml += `
      <g class="daybox">
        <rect x="${dayX}" y="${TIMELINE_Y}" width="${dayWidth}" height="${TIMELINE_HEIGHT}" class="${bgClass}" />
        <text x="${dayX + dayWidth / 2}" y="${TIMELINE_Y + 28}" class="timeline-day-label" text-anchor="middle">
          ${formatLocalDate('UTC', dayDate)}
        </text>
      </g>
    `;

    // Draw Hour Ticks inside the Day Box
    for (let h = 0; h < 24; h++) {
      const tickX = dayX + h * pixelsPerHour;
      let tickClass = 'timeline-hour-tick';
      let showLabel = false;
      let labelText = '';

      if (h === 6) {
        showLabel = true;
        labelText = '6 AM';
        tickClass = 'timeline-hour-tick-major';
      } else if (h === 12) {
        showLabel = true;
        labelText = 'Noon';
        tickClass = 'timeline-hour-tick-major';
      } else if (h === 18) {
        showLabel = true;
        labelText = '6 PM';
        tickClass = 'timeline-hour-tick-major';
      } else if (h === 0) {
        tickClass = 'timeline-hour-tick-midnight';
      }

      svgHtml += `
        <line x1="${tickX}" y1="${TIMELINE_Y + TIMELINE_HEIGHT - (showLabel ? 15 : 8)}" x2="${tickX}" y2="${TIMELINE_Y + TIMELINE_HEIGHT}" class="${tickClass}" />
      `;

      if (showLabel) {
        svgHtml += `
          <text x="${tickX}" y="${TIMELINE_Y + TIMELINE_HEIGHT - 22}" class="timeline-hour-label" text-anchor="middle">
            ${labelText}
          </text>
        `;
      }
    }
  }

  // 3. Calculate coordinates for all City Markers (relative to averageOffset)
  const markers = activeCities.map((city, index) => {
    const offsetMinutes = getTimezoneOffset(city.timezone, centerUtcTime);
    // x = centerX + (offsetMinutes - averageOffset) * pixelsPerMinute
    const x = centerX + (offsetMinutes - averageOffset) * (pixelsPerHour / 60);
    const localTimeDate = new Date(centerUtcTime.getTime() + offsetMinutes * 60000);
    const inDst = isTimezoneInDst(city.timezone, centerUtcTime);

    return {
      city,
      index,
      x,
      localTimeDate,
      offsetMinutes,
      inDst
    };
  });

  // Sort markers by x position to perform overlap resolution
  const sortedMarkers = [...markers].sort((a, b) => a.x - b.x);

  // Overlap resolution (push overlapping cards vertically down)
  const previousPlacements = []; // stores { xStart, xEnd, y }

  sortedMarkers.forEach((marker) => {
    let cardY = TIMELINE_Y + TIMELINE_HEIGHT + 35; // Default spacing below timeline
    const cardHalfWidth = CARD_WIDTH / 2;
    const xStart = marker.x - cardHalfWidth - 10; // with margin
    const xEnd = marker.x + cardHalfWidth + 10;

    let colliding = true;
    while (colliding) {
      colliding = false;
      for (const placement of previousPlacements) {
        if (placement.y === cardY && !(xEnd < placement.xStart || xStart > placement.xEnd)) {
          colliding = true;
          cardY += CARD_HEIGHT + 20; // Move down to next row
          break;
        }
      }
    }

    marker.cardY = cardY;
    previousPlacements.push({ xStart, xEnd, y: cardY });
  });

  // Dynamically calculate required canvas height so stacked overlap cards are never cut off
  const maxCardY = markers.reduce((max, m) => m.cardY > max ? m.cardY : max, TIMELINE_Y + TIMELINE_HEIGHT + 35);
  const svgHeight = Math.max(450, maxCardY + CARD_HEIGHT + 25);
  svg.style.height = `${svgHeight}px`;
  svg.setAttribute('viewBox', `0 0 ${width} ${svgHeight}`);

  // 4. Draw City Markers
  markers.forEach((marker) => {
    const isHovered = hoveredCityIndex === marker.index;
    const isAnyHovered = hoveredCityIndex !== null;
    
    // Determine Sun/Moon indicator based on local hour
    const localHour = marker.localTimeDate.getUTCHours();
    const dayNightIcon = (localHour >= 6 && localHour < 18) ? '☼' : '☾';
    const dayNightClass = (localHour >= 6 && localHour < 18) ? 'day-icon' : 'night-icon';

    // Format local time or relative offset string
    let timeString = '';
    if (isAnyHovered && !isHovered) {
      // Show relative offset to hovered city
      const hoveredMarker = markers[hoveredCityIndex];
      const diffMinutes = marker.offsetMinutes - hoveredMarker.offsetMinutes;
      const diffHours = diffMinutes / 60;
      if (diffHours === 0) {
        timeString = 'same time';
      } else {
        const sign = diffHours > 0 ? '+' : '';
        // format to avoid trailing decimals where possible
        timeString = `${sign}${parseFloat(diffHours.toFixed(1))}h`;
      }
    } else {
      timeString = formatLocalTime(marker.city.timezone, marker.localTimeDate, timeFormat === '24h');
    }

    svgHtml += `
      <g class="city-marker ${isHovered ? 'hovered' : ''}" data-index="${marker.index}">
        <!-- Marker line extending down to the card -->
        <line x1="${marker.x}" y1="${TIMELINE_Y}" x2="${marker.x}" y2="${marker.cardY}" class="marker-line" />
        
        <!-- City Card Group -->
        <g class="city-card-group" transform="translate(${marker.x - CARD_WIDTH / 2}, ${marker.cardY})">
          <!-- Card Background Rect -->
          <rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" rx="12" class="city-card-bg" />
          
          <!-- City Name & Icon -->
          <text x="14" y="26" class="city-card-title">
            ${marker.city.name}
          </text>
          
          <!-- Sun/Moon Icon -->
          <text x="${CARD_WIDTH - 32}" y="26" class="city-card-icon ${dayNightClass}">
            ${dayNightIcon}
          </text>

          <!-- Time / Offset Text -->
          <text x="14" y="48" class="city-card-time">
            ${timeString}
          </text>

          <!-- Close / Remove Hotspot (Drawn on top) -->
          <g class="remove-btn" data-index="${marker.index}">
            <rect x="${CARD_WIDTH - 26}" y="36" width="20" height="20" fill="transparent" />
            <text x="${CARD_WIDTH - 16}" y="50" class="remove-btn-text" text-anchor="middle">×</text>
          </g>
        </g>
      </g>
    `;
  });

  // Set the assembled HTML to the SVG element
  svg.innerHTML = svgHtml;
}

// Event Delegation for SVG Interactions
svg.addEventListener('mousedown', (e) => {
  // Check if click was on a remove button
  const removeBtn = e.target.closest('.remove-btn');
  if (removeBtn) {
    const index = parseInt(removeBtn.getAttribute('data-index'));
    activeCities.splice(index, 1);
    saveCitiesToStorage();
    render();
    return;
  }

  // Check if click was on a card to hover (e.g. for touch/mobile)
  const marker = e.target.closest('.city-marker');
  if (marker) {
    const index = parseInt(marker.getAttribute('data-index'));
    hoveredCityIndex = index;
    render();
  }

  // Start Timeline drag
  // Do not drag if clicking on buttons
  if (e.target.closest('.remove-btn')) return;

  isDragging = true;
  dragStartX = e.clientX;
  dragStartScrollOffset = scrollOffsetSeconds;
  svg.style.cursor = 'grabbing';
});

window.addEventListener('mousemove', (e) => {
  // Handle hover highlighting
  const marker = e.target.closest('.city-marker');
  if (marker) {
    const index = parseInt(marker.getAttribute('data-index'));
    if (hoveredCityIndex !== index) {
      hoveredCityIndex = index;
      render();
    }
  } else if (hoveredCityIndex !== null && !isDragging) {
    hoveredCityIndex = null;
    render();
  }

  // Handle Dragging
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  // dx is in pixels, convert to seconds
  // scrollOffsetSeconds decreases as we drag right (to slide timeline left)
  const secondsDiff = dx * (currentMsPerPixel / 1000);
  scrollOffsetSeconds = dragStartScrollOffset - secondsDiff;
  render();
});

window.addEventListener('mouseup', () => {
  if (isDragging) {
    isDragging = false;
    svg.style.cursor = 'grab';
    saveCitiesToStorage();
  }
});

// Event Delegation for Touch Events (Mobile Support)
svg.addEventListener('touchstart', (e) => {
  const touch = e.touches[0];
  const removeBtn = e.target.closest('.remove-btn');
  if (removeBtn) {
    const index = parseInt(removeBtn.getAttribute('data-index'));
    activeCities.splice(index, 1);
    saveCitiesToStorage();
    render();
    return;
  }

  const marker = e.target.closest('.city-marker');
  if (marker) {
    const index = parseInt(marker.getAttribute('data-index'));
    hoveredCityIndex = index;
  }

  isDragging = true;
  dragStartX = touch.clientX;
  dragStartScrollOffset = scrollOffsetSeconds;
});

window.addEventListener('touchmove', (e) => {
  if (!isDragging) return;
  const touch = e.touches[0];
  const dx = touch.clientX - dragStartX;
  const secondsDiff = dx * (currentMsPerPixel / 1000);
  scrollOffsetSeconds = dragStartScrollOffset - secondsDiff;
  render();
});

window.addEventListener('touchend', () => {
  isDragging = false;
  saveCitiesToStorage();
});

// Controls & Buttons Handlers
document.getElementById('reset').addEventListener('click', (e) => {
  e.preventDefault();
  scrollOffsetSeconds = 0;
  render();
  saveCitiesToStorage();
});

document.getElementById('am-pm-format').addEventListener('click', (e) => {
  e.preventDefault();
  timeFormat = 'ampm';
  document.getElementById('am-pm-format').classList.add('active');
  document.getElementById('mil-format').classList.remove('active');
  render();
});

document.getElementById('mil-format').addEventListener('click', (e) => {
  e.preventDefault();
  timeFormat = '24h';
  document.getElementById('mil-format').classList.add('active');
  document.getElementById('am-pm-format').classList.remove('active');
  render();
});

// Viewport step adjust buttons
document.getElementById('moveahead').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds += 24 * 3600; render(); });
document.getElementById('moveback').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds -= 24 * 3600; render(); });
document.getElementById('add12hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds += 12 * 3600; render(); });
document.getElementById('subtract12hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds -= 12 * 3600; render(); });
document.getElementById('add8hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds += 8 * 3600; render(); });
document.getElementById('subtract8hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds -= 8 * 3600; render(); });
document.getElementById('add1hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds += 1 * 3600; render(); });
document.getElementById('subtract1hours').addEventListener('click', (e) => { e.preventDefault(); scrollOffsetSeconds -= 1 * 3600; render(); });

// Search & Autocomplete Typeahead
searchInput.addEventListener('input', (e) => {
  const query = e.target.value.trim().toLowerCase();
  
  if (query.length < 2) {
    suggestionsList.innerHTML = '';
    suggestionsList.style.display = 'none';
    return;
  }

  // Filter the pre-sorted database. Max 8 suggestions
  const matches = [];
  for (let i = 0; i < citiesDatabase.length; i++) {
    const cityRecord = citiesDatabase[i]; // [name, countryCode, timezone]
    const cityName = cityRecord[0];
    const countryCode = cityRecord[1];
    
    if (cityName.toLowerCase().includes(query)) {
      matches.push(cityRecord);
      if (matches.length >= 8) break;
    }
  }

  if (matches.length === 0) {
    suggestionsList.innerHTML = '<li class="no-results">No cities found</li>';
  } else {
    suggestionsList.innerHTML = matches.map((match, idx) => `
      <li data-index="${idx}">
        <span class="city-name">${match[0]}</span>, 
        <span class="country-name">${match[1]}</span>
      </li>
    `).join('');
  }
  suggestionsList.style.display = 'block';

  // Attach click listeners to suggestions
  const items = suggestionsList.querySelectorAll('li[data-index]');
  items.forEach((item) => {
    item.addEventListener('click', () => {
      const idx = parseInt(item.getAttribute('data-index'));
      const selected = matches[idx];
      
      // Prevent duplicates
      const exists = activeCities.some(c => c.timezone === selected[2] && c.name === selected[0]);
      if (!exists) {
        activeCities.push({
          name: selected[0],
          country: selected[1],
          timezone: selected[2]
        });
        saveCitiesToStorage();
        render();
      }

      searchInput.value = '';
      suggestionsList.innerHTML = '';
      suggestionsList.style.display = 'none';
    });
  });
});

// Close suggestions when clicking outside
document.addEventListener('click', (e) => {
  if (e.target !== searchInput && e.target !== suggestionsList) {
    suggestionsList.style.display = 'none';
  }
});

// Live ticking: advance scroll offset by 1 second every second to keep timeline live
function startTick() {
  setInterval(() => {
    // Only tick if not currently dragging
    if (!isDragging) {
      scrollOffsetSeconds += 1;
      render();
    }
  }, 1000);
}

// Window resize handling
window.addEventListener('resize', render);

// Main Init block
(async function init() {
  loadCitiesFromStorage();
  render();
  startTick();
  await loadCitiesDatabase();
})();
