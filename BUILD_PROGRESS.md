# Build progress

| Phase | Status |
| --- | --- |
| 1. References and design | Done |
| 2. Architecture | Done |
| 3. GitHub integration and backend | Done. Exact mode needs a token |
| 4. Procedural world engine | Done |
| 5. Terra | Done, 14 building types |
| 6. Sakura | Done, 13 building types |
| 7. Civilization progression | Done, 12 levels |
| 8. Interface | Done |
| 9. Cameras and animation | Done |
| 10. Sharing and persistence | Done. One-press LinkedIn and Supabase need keys |
| 11. Performance | Done, measured on one machine |
| 12. Security review | Done, see `docs/security.md` |
| 13. Testing | Done, see `TEST_REPORT.md` |
| 14. Deployment | GitHub Pages workflow. Ready for Vercel |
| 15. Final verification | Done |

## Design direction

The references are slabs of earth with a world on top. The interface is cut from the same slab: every panel, button and headline has a clean face, a band of turf and a band of soil. Terra takes its colours from the solarpunk references, Sakura from the isometric Kyoto block and the bold blue poster.

## Known gaps

- Custom date ranges work through `?from=` and `?to=` in the address, up to twelve calendar months. There is no picker for them yet.
- Earlier years, and so Types II and III, need the exact calendar.
- Weather and seasons change plants, light, ground and particles. They do not change people or traffic.
