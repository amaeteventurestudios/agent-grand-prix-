# The machines

Every team races the same three machines in its own colours. There is no better car to pick: a race comes
down to the drivers, the setup and the calls.

| Id in the game | Machine | Where it races | Sources |
|---|---|---|---|
| `hypercar` | single-seat hypercar | every circuit, and the road legs of the Detroit 2091 race | `art/vehicles/hypercar` |
| `skiff` | J-foil race boat | the water leg of the Detroit 2091 race (`js/sky`) | `art/vehicles/raceboat` |
| `swift` | eVTOL with three double rotors | the air leg of the Detroit 2091 race | `art/vehicles/evtol` |

`art/vehicles/README.md` says how each folder is laid out and how to rebuild a machine. For the game, export
the `track` version, rename its levels to the id above, and compress it:

```
npx gltfpack@0.22.0 -i <in.glb> -o assets/vehicles/<id>/<id>.glb -cc -kn -km -vp 14 -vn 8 -vc 8
```

A model has three levels of detail (`<id>_LOD0` to `_LOD2`) and these named parts: `wheel_FL/FR/RL/RR`,
`prop_<left|right|nose>_<upper|lower>`, and `glass` for the canopy. The compressor moves each mesh into an
unnamed node inside the named one, so `js/cars.js` reads names from the parents too.

The livery mask is painted into vertex colours: R main colour, G accent, B lights, A finish. The game tints it
per team, with a one-pixel step at 0.5 so edges stay crisp.

Saves, replays and live rooms from before may still name one of the ten older cars. They race the hypercar.

## Setups

A setup moves strength between corners, braking and straights (`SETUPS` in `js/carspec.js`). One step is worth
0.4% of lap time averaged over every circuit, and the three always add up to zero, so no setup is faster
everywhere: it suits some circuits and not others. Racing earns the R&D points that open stronger ones
(`js/rnd.js`).

Checks: `node tools/test/cars.test.mjs`.

The racer you see at the stops of the 2091 track is built by `art/people/racer.py`, then compressed. Keep the
texture coordinates, which the game needs although the file carries no pictures:

```
python art/people/racer.py OUT_DIR
npx gltfpack@0.22.0 -i OUT_DIR/racer.glb -o assets/people/racer.glb -cc -kn -kv -vtf
```
