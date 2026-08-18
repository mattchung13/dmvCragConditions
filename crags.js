// Crag data for the DMV area.
// riverGauge: true means we also cross-check the Potomac gauge at Little Falls,
// since these crags sit right along the river and high water changes the approach.

const CRAGS = [
  {
    id: "carderock",
    name: "Carderock",
    state: "MD",
    lat: 38.9721,
    lon: -77.2394,
    rock: "Metagraywacke",
    approach: "5 min flat walk",
    riverGauge: true,
    dryHours: 36, // this rock sheds water fast, tolerant of a shorter dry window
    note: "Popular top-rope crag right on the C&O Canal towpath. Great after-work option."
  },
  {
    id: "great-falls-va",
    name: "Great Falls, VA",
    state: "VA",
    lat: 38.9977,
    lon: -77.2494,
    rock: "Metagraywacke",
    approach: "15–25 min, uneven trail",
    riverGauge: true,
    dryHours: 48,
    note: "Bear Island / Buzzard's Rock. Exposed, traditional lines. River level matters most here."
  },
  {
    id: "great-falls-md",
    name: "Great Falls, MD",
    state: "MD",
    lat: 39.0004,
    lon: -77.2483,
    rock: "Metagraywacke",
    approach: "10–20 min",
    riverGauge: true,
    dryHours: 48,
    note: "Billy Goat Trail cliffs. Watch the water, the approach ledges flood first."
  },
  {
    id: "old-rag",
    name: "Old Rag",
    state: "VA",
    lat: 38.5701,
    lon: -78.2911,
    rock: "Granite",
    approach: "45–60 min hike",
    riverGauge: false,
    dryHours: 24,
    note: "Shenandoah granite, dries fast. Mostly a scramble destination but a real crag worth the drive."
  },
  {
    id: "seneca-rocks",
    name: "Seneca Rocks",
    state: "WV",
    lat: 38.8365,
    lon: -79.3792,
    rock: "Tuscarora Quartzite",
    approach: "20–40 min depending on route",
    riverGauge: false,
    dryHours: 24,
    note: "The DMV's weekend classic. Worth the 3-hour drive when conditions line up."
  },
  {
    id: "rocks-state-park",
    name: "Rocks State Park",
    state: "MD",
    lat: 39.6971,
    lon: -76.3897,
    rock: "Serpentinite",
    approach: "10 min",
    riverGauge: false,
    dryHours: 24,
    note: "King and Queen Seat. Short, sharp routes, a solid closer-to-home option north of Baltimore."
  }
];
