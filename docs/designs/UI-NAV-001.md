# Odin archive navigation

This record describes revision 102. The current design moves NetCDF into the Access directory and adds the scientific navigation and display flows. [Current handoff](UI-NAV-002.md)

The Odin UI Penpot file contains two prototype flows on the page **UI-NAV-001 · Three ways into the archive**. Select the desktop or phone Home board and use View mode to follow the links. The logo returns to Home. [Open the design in Penpot](https://design.penpot.app/?screen=workspace&team-id=08b470c5-dda4-812a-8008-debe12e2cdfb&file-id=110d30a4-9d92-80de-8008-ee405687389b&page-id=662a537a-ba48-80d4-8009-1615792a3b80)

| Screen and route | Desktop board (1280 px wide) | Phone board (390 px wide) |
| --- | --- | --- |
| Home `/` | `662a537a-ba48-80d4-8009-1615794692ef` | `662a537a-ba48-80d4-8009-16157989c37a` |
| Explore data `/explore` | `662a537a-ba48-80d4-8009-16157979b964` | `662a537a-ba48-80d4-8009-1615798f1b9e` |
| About the mission `/mission` | `662a537a-ba48-80d4-8009-1615797ffe08` | `662a537a-ba48-80d4-8009-16157993d7cb` |
| Access data `/data_access` | `662a537a-ba48-80d4-8009-16157985bc94` | `662a537a-ba48-80d4-8009-161579995f29` |

## Layout and interactions

- Home places **Explore data** and **Browse NetCDF files** before the directory and, on phones, before the mission illustration. The directory explains each of the three tasks and includes shortcuts to individual destinations. The illustration reuses `public/images/odin665.jpg` with a descriptive caption.
- The three primary links remain visible across the site. On phones the links have their own row under the brand and wrap as text grows. A rule marks the active section. Keyboard users can skip the navigation, see focus, and follow the same links in reading order.
- Explore leads to the profile and spectrum calendars, the annual scan-count chart and the diagram of how a spectrum becomes a profile. Its chart supports opening a year's monthly distribution.
- Mission groups the spacecraft, SMR and OSIRIS with processing documents, published articles and mission updates. The instrument page retains diagrams and technical depth.
- Access presents NetCDF first, then Parquet and LLM-assisted queries. The NetCDF action opens the public catalog directly. The Parquet section separates file selection from the small ozone-file example. The assistant section directs visitors to connect their own client to Odin MCP. [NetCDF catalog](https://odin-l2netcdf.s3.eu-north-1.amazonaws.com/dataset-20261120/index.html)
- Use the existing Roboto family, 16–17 px body copy, 14 px supporting copy, 1 px section rules, persistent focus outlines and 44 px primary controls. Desktop Access aligns section names with explanatory text in two columns. Mobile stacks the name, description and action. The prototype uses a white surface and blue links. The application uses its existing light and dark theme tokens.

## Chart source and verification

The prototype sums the 18 frequency-mode counts for each of the 26 years in the published timeline. All 468 input counts are present. The 2026 sum is zero and appears as a baseline mark. Each year's layer carries its exact count and links to the year statistics. The React plot retains its per-mode segments, exact-value inspection, release information and loading, empty and error states. The mission board includes two example publication entries, and the application displays the full reading list. [Public scan-count timeline](https://odin-smr.org/rest_api/v5/statistics/freqmode/timeline/)

Observed 2026-12-12. The timeline reported `X-Odin-Source` = `s3-statistics`, release `l1-statistics-2026-bc3a0b2bca9d4c60`, manifest SHA-256 `807df940b21a7693c371bf1d3774f565f201ef6c60f63f237eb6ce3e3a2b7b39` and response-body SHA-256 `2892f4f872193673c9e7e9cb1cd94b5645d8fa0c197f997d739cb4b313503ace`.

Penpot revision 102 contained eight editable boards, two prototype starting points and 138 click actions. Every board-to-board target resolved and each outbound action used HTTPS. The file validator returned an empty error list. Exact Roboto was applied after the initial export revealed a font substitution. A second bounds check found no clipped text or layers outside a board. Review covered the native PNG exports and the corresponding browser layouts, including the phone layout with both application themes. The browser uses its existing scientific plots, reading lists and theme switch. The Penpot prototype demonstrates navigation and download paths.
