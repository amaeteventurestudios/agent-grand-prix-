# Agent Grand Prix vehicles

Three single-seat racers: `hypercar` (road), `raceboat` (water) and `evtol` (air). Each folder holds:

- `detailed/`: the Blender file, plus FBX, GLB and OBJ. Keep each `.mtl` beside its `.obj`, because it holds the colors.
- `game/`: a lighter GLB with three levels of detail, and the race version that the 2091 practice track loads.
- `engineering/`: every part as its own mesh in millimeters (OBJ), a parts table (CSV) and overall sizes (JSON). These are meshes, not CAD solids.
- `source/`: the Python that builds the model. It needs `bpy==5.3.1` and `numpy`; run `build.py`, then `export.py OUT_DIR detailed` (or `game`, `track`, `engineering`).
- `pictures/`: a few renders.

In the Blender files, select the object called `CONTROLS` and open Object Properties > Custom Properties to move the parts: steering, canopy, propellers and lights, or pull the whole machine apart with `explode`.
