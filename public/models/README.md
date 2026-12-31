# Custom Blender `.glb` Models

This folder is wired into `src/assets/modelLoader.js`.

When you export any custom 3D prop from Blender, save it here as a binary glTF (`.glb`) using these recommended export settings:
- **Format:** `glTF Binary (.glb)`
- **Transform:** `+Y Up` (Blender default for glTF)
- **Scale:** Real-world meters (e.g., desk ~1.6m wide × 0.78m tall)
- **Include:** Selected Objects, Apply Modifiers, Materials, UVs

### Supported Optional Replacement Filenames
Drop any of these files into `public/models/` and the game will automatically load them in place of the procedural mesh while keeping puzzle interactions intact:

- `desk.glb` — Captain's Mahogany Desk
- `bookshelf.glb` — West Wall Bookshelf
- `sea_chest.glb` — Captain's Sea Chest
- `chart_table.glb` — Navigation Chart Table
- `brass_safe.glb` — Wall Brass Safe
- `globe.glb` — Brass & Wood Floor Globe
- `ship_wheel.glb` — Wall-Mounted Ship's Wheel
- `cabin_door.glb` — North Bulkhead Exit Door
- `lantern.glb` — Hanging Brass Oil Lantern
