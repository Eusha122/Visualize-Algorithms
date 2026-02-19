# Visualize Algorithms

This is a small browser demo to visualize algorithms:

- Pathfinding: Dijkstra / A* / Weighted A* / BFS / Greedy, 4-up compare, maze generation, weighted terrain
- Sorting: common sorts (step/run/pause)

## Run

Open `index.html` in a browser.

If your browser blocks local files, run a tiny local server:

```powershell
cd "j:\dikstra algorithm"
python -m http.server 5173
```

Then open `http://localhost:5173`.

## Controls

- Use `Mode` to switch between Pathfinding / Sorting / Searching / Trees.

## Notes

- Sound loops while an algorithm is running and stops when it completes.
