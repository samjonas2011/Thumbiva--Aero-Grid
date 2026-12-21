THUMBIVA — Aero-Grid 4D

Autonomous Drone Delivery Path Optimization Using Coordinate Grids and 4D Spatiotemporal Graphs
THUMBIVA addresses last-mile autonomous drone navigation over complex, high-gradient terrain by modeling the environment as a weighted 4D graph (x, y, z, t). The system computes terrain- and weather-aware trajectories using admissible A* search, multi-objective Pareto optimization, Q-Learning, and real-time COCO-SSD obstacle detection, transmitting mission waypoints directly to ArduPilot flight controllers via MAVLink.

Core Architecture & Algorithms


1. 4D Terrain Cost Matrix

Edge weights C[u, v] incorporate distance, positive elevation slope from NASA SRTM 90m DEM data, directional wind vectors, weather severity, and dynamic AI collision penalties:
text
C[u, v] = ||d(u, v)|| * (1 + α * slope⁺) * (1 + β * headwind) * (1 + γ * weather) * η_AI(v)
Use code with caution.
• Parameters: α = 15, β = 0.06, γ = 0.25 (rain) / 1.5 (storm)

2. Pathfinding & Temporal Deconfliction

• Optimal A* Search: Achieves a 74% reduction in node expansions compared to Dijkstra's algorithm (180 vs. 700 nodes) while guaranteeing optimal path cost.
• 4D Spatiotemporal Separation: Records cell occupancy timestamps τ(n) and applies a collision penalty (η_AI = 10⁴) whenever |t(n) - t| < 30s, preventing multi-drone airspace conflicts.

3. Multi-Objective & Reinforcement Layers

• Pareto Front Optimization: Evaluates Fastest (α = 0), Balanced (α = 20), and Safest (α = 60) weight configurations in parallel, yielding 25–40% energy savings.
• TSP & Critical Path Method (CPM): Solves closed-loop multi-node delivery tours ((n! / 2) cycles) and enforces a minimum 20% battery reserve threshold.
• Q-Learning & Computer Vision: Converges on obstacle-avoidance policies within 300–500 episodes (α = 0.1, γ = 0.95), while TensorFlow.js (COCO-SSD) maps high-confidence detections (s > 0.6) to 15m dynamic no-fly zones for live re-planning.

Key Performance Metrics


Metric	Benchmark / Result
A* Efficiency
	74% fewer node expansions vs. Dijkstra
Energy Optimization
	25–40% savings via Pareto front selection
Temporal Safety Margin
	Zero collisions with Δt_safe = 30s
Horizontal GPS Accuracy
	< 5m RMSE
Vision Inference
	~5 FPS at > 85% confidence threshold


Technology Stack

• Simulation & Visualization: JavaScript (ES6+), HTML5/CSS3, Three.js (r128), Leaflet (1.9.4), TensorFlow.js (COCO-SSD)
• Backend & Telemetry: Node.js, WebSockets, Python (pymavlink)
• Geospatial & Environmental Data: NASA SRTM 90m DEM (OpenTopoData), Open-Meteo API, OpenStreetMap (Overpass API)
• Flight Hardware Integration: F450 Frame, ArduPilot 4.5.x, NEO-M8N GPS/Compass, BMP280, ESP32-WROOM-32U, ESP32-CAM (OV2640)

Repository Structure

Show Code
Download diagram SVG
