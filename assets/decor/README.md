# CC0 scenery sources

These are the three editable reference meshes used by Last Signal 2.2. They are licensed CC0 1.0 Universal, https://creativecommons.org/publicdomain/zero/1.0/. Attribution is optional and included. The source archives contained unrelated assets; those are not shipped. The two Kenney license notices are included alongside the files.

| Local original | Credit and license | Retrieved from |
| --- | --- | --- |
| `dish.glb` (`satelliteDish.glb`, 274 triangles) | [Kenney, Space Kit](https://kenney.nl/assets/space-kit); [Poly Pizza listing](https://poly.pizza/m/IDRrztoAMB) | [Upstream model copy with pack notice](https://github.com/euuuuuuan/voidclad-public/tree/main/assets/vendor/kenney_space_kit) |
| `awning.glb` (`detail-awning.glb`, 40 triangles) and `Textures/colormap.png` | [Kenney, City Kit Commercial](https://kenney.nl/assets/city-kit-commercial) | [Kenney's OpenGameArt upload, City Kit Commercial v2.1](https://opengameart.org/content/city-kit-commercial) |
| `antenna.glb` (`Roof Antenna.glb`, 492 triangles) | [Quaternius, Ultimate Space Kit](https://quaternius.com/packs/ultimatespacekit.html); [Poly Pizza listing and CC0 notice](https://poly.pizza/m/Fbdg52kqJ6) | [Ultimate Space Kit CC0 mirror, GLB conversion](https://opengameart.org/content/ultimate-space-kit-by-quaternius) |

The game does not load any of the GLBs or textures. `npm run bake:decor` reads the three pinned originals locally, centers and quantizes their geometry, maps the original material/UV swatches to a small in-game palette, and updates `src/data/decor-baked.mjs`. Then `npm run build` embeds that module in the single HTML. The WebGL renderer shares a material and instance batch per district, and the Canvas2D renderer caches angled sprites made from the same mesh. Edit scale, palette and placement in `src/data/decor.mjs`. Gameplay logic never reads these assets.
