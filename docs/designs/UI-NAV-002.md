# Site-wide interaction review

Open either Home board in View mode. The shared Penpot page contains 1280 px and 390 px versions of the archive hubs, observation selection, scan map and list, profile styles, monthly statistics and document library. The prototype was checked on 2026-12-12 at file revision 137. [Open the Odin UI design](https://design.penpot.app/?screen=workspace&team-id=08b470c5-dda4-812a-8008-debe12e2cdfb&file-id=110d30a4-9d92-80de-8008-ee405687389b&page-id=662a537a-ba48-80d4-8009-1615792a3b80)

| Screen | Route or state | Desktop board | Phone board |
| --- | --- | --- | --- |
| Home | `/` | `662a537a-ba48-80d4-8009-1615794692ef` | `662a537a-ba48-80d4-8009-16157989c37a` |
| Explore | `/explore` | `662a537a-ba48-80d4-8009-16157979b964` | `662a537a-ba48-80d4-8009-1615798f1b9e` |
| Mission | `/mission` | `662a537a-ba48-80d4-8009-1615797ffe08` | `662a537a-ba48-80d4-8009-16157993d7cb` |
| Access methods | `/data_access` | `662a537a-ba48-80d4-8009-16157985bc94` | `662a537a-ba48-80d4-8009-161579995f29` |
| Observation calendar | `/level2/calendar` | `662a537a-ba48-80d4-8009-1619c6ff650f` | `662a537a-ba48-80d4-8009-1619c734aa46` |
| Scan map and list | `/level2/calendar/:year/:month/:day/:fm` | `662a537a-ba48-80d4-8009-1619c709bcc0` | `662a537a-ba48-80d4-8009-1619c73b9f6d` |
| Default line profile | Selected Level 2 scan | `662a537a-ba48-80d4-8009-1619c7118c8a` | `662a537a-ba48-80d4-8009-1619c7425b52` |
| Optional bars | Same selected Level 2 scan | `662a537a-ba48-80d4-8009-1619c718f410` | `662a537a-ba48-80d4-8009-1619c749e884` |
| Monthly statistics | `/level1/statistics/2015` | `662a537a-ba48-80d4-8009-1619c72a5548` | `662a537a-ba48-80d4-8009-1619c756ea18` |
| Documentation | `/documentation` | `662a537a-ba48-80d4-8009-1619c7206af0` | `662a537a-ba48-80d4-8009-1619c75020d4` |

## Interactions

- Home has one primary action, **Explore data**. The access directory gives NetCDF, Parquet and LLM-assisted queries the same link treatment. On the Access page, each method has a short description and a text link, with the one-file Parquet example beside its archive browser. [Public NetCDF catalog](https://odin-l2netcdf.s3.eu-north-1.amazonaws.com/dataset-20261120/index.html)
- Clicking an annual bar opens its monthly comparison in one action. The prototype connects 2015 to an editable monthly board. Other year marks open their individual public statistics pages. The application also supports keyboard activation and a year input. Hover and focus reveal counts without changing years.
- From Explore, follow **Atmospheric profiles** to the January calendar. Activate the 11 January FM 1 entry to see the scan map and list, then open scan 1000. The initial calendar states the task and presents available days. The selected state reveals the results and provides a return to the calendar. Desktop uses a month grid and phone uses an agenda. The production component supports both scan identities, arbitrary catalogue dates and linked selection.
- The profile opens as a line. Click **Bars** and then **Line** to change the encoding for the same scan, units and response markers. The application shares this control across the scan’s gas profiles. Both sample states include values equivalent to the plotted points. Preserve the existing controls for inspection, axes, zoom, exact values and downloads in the application. Preserve gaps and isolated levels in line mode and the zero baseline in bar mode.
- Mission leads to the document library, with visible PDF links, file dates, observing-plan instructions and a route back to articles. Each document is a single direct link. For longer guides, expose section destinations near the title and let visitors read the sections in sequence. The React document library uses a single processing and validation list. The boards show the same nine PDFs grouped by subject.

## Data shown in the boards

- The calendar, scan positions and ozone profile use the explicitly labelled interface fixture from `tests/ui-visual-flows.mjs`. It contains two scans on 2015-01-11 UTC in FM 1. Scan 1000 has latitude 30° and source longitude 190°, plotted at the equivalent −170°. Scan 1001 has latitude −10° and longitude 10°. The design uses the existing Natural Earth projection for the map.
- The fixture supplies VMRs of 1, 2 and 3 ppmv at altitudes of 10,000, 20,000 and 30,000 m, with measurement responses of 0.5, 0.9 and 0.8. Exactly 0.8 is an open marker. The fixture has no uncertainty arrays. Bar heights span adjacent grid midpoints. The React renderer handles missing response, gaps, negative values and reported uncertainties where supplied.
- The monthly board sums all 18 supplied Level 1 frequency-mode counts for each of the 12 months. The public timeline identified release `l1-statistics-2026-bc3a0b2bca9d4c60`, source `s3-statistics`, manifest SHA-256 `807df940b21a7693c371bf1d3774f565f201ef6c60f63f237eb6ce3e3a2b7b39` and response-body SHA-256 `6f1a72a131be9588370a68197ee7e6b48ede12a0be5dfc173b7901b400475d8d`. All 216 source counts were present. The full application shows the frequency-mode breakdown and Level 2 comparison, including missing series. The annual board’s public source is recorded in the [original handoff](UI-NAV-001.md). [2015 monthly statistics source](https://odin-smr.org/rest_api/v5/statistics/freqmode/timeline/?year=2015)

## Verification

The page has 20 boards and 238 click actions. Every native board target resolved; every outbound target used HTTPS. The file validator returned no errors. Checks covered the exact chart-style destinations, the calendar-to-profile path, individual file links, all 12 month counts, native text bounds and board containment. Review included the native board exports and browser examples of light/dark layouts, annual drill-down and the profile renderer. The dedicated Penpot profile screens isolate the style switch. The application embeds the switch and graphs in the selected scan view.

## Chart labels and precision

The annual count axis advances by 200,000 scans and the monthly axis by 10,000. Annual year labels use five-year intervals from 2005 to 2025, and the caption gives the full 2001–2026 range. Every month has a label on desktop. Phone labels alternate months from January through November. The bars retain all 26 annual and 12 monthly totals from the source release.

Both Level 2 views use steps of 10,000 m for altitude and 1 ppmv for ozone VMR. Graphical measurements use at most four significant digits. The underlying fixture values, measurement response, UTC date, frequency mode and exact scan identifier 1000 are preserved.

The revision 139 check compared all 38 plotted totals with the release, verified the three retrieval levels in both profile styles, and checked all 238 click actions and 20 board bounds. The three updated native exports showed legible, centered date labels at 1280 px and 390 px.

## Scientific units and atmospheric temperature

The editable handoff [Odin scientific units](Odin-scientific-units.penpot) contains 1280 px and 390 px versions of the following six views. The 2026-12-12 Penpot editor requests timed out after 120 seconds during the sync attempt. Revision 139 remains the last verified revision of the shared page. The board IDs below belong to the separate importable package.

| View | Desktop board | Phone board |
| --- | --- | --- |
| Scan map and coordinate table | `9a3b2eaf-92fe-8011-8009-163563243a48` | `9a3b2eaf-92fe-8011-8009-1635638c3441` |
| Ozone profile, line | `9a3b2eaf-92fe-8011-8009-163563243a49` | `9a3b2eaf-92fe-8011-8009-1635638c3442` |
| Ozone profile, bars | `9a3b2eaf-92fe-8011-8009-163563243a4a` | `9a3b2eaf-92fe-8011-8009-1635638c3443` |
| Atmospheric temperature, line | `9a3b2eaf-92fe-8011-8009-163563243a4b` | `9a3b2eaf-92fe-8011-8009-1635638c3444` |
| Atmospheric temperature, bars | `9a3b2eaf-92fe-8011-8009-163563243a4c` | `9a3b2eaf-92fe-8011-8009-1635638c3445` |
| Brightness temperature spectrum | `9a3b2eaf-92fe-8011-8009-163563243a4d` | `9a3b2eaf-92fe-8011-8009-1635638c3446` |

- The map table displays source coordinates to two decimal places. For the existing illustrative scan 1000 this gives 30.00° latitude and 190.00° longitude. The plotted longitude is equivalent to −170.00°. The ozone profile displays the same retrieved levels at 10, 20 and 30 km. Its two style controls link to the corresponding native boards.
- **Atmospheric temperature** uses the named product `Temperature-545GHz-15to65km` for scan 14205733121 on 9 September 2023 UTC, frequency mode 2. All 46 paired temperature and altitude values retain their source ordering. Filled and open marks distinguish measurement responses above 0.8 from those at or below 0.8. Whiskers show the reported total error in kelvin. The default line view fits the retrieval and its whiskers. Bars start at zero kelvin and span adjacent altitude midpoints. Level 23 is 236.6 K at 59.64 km, with total error 3.544 K and measurement response 0.9684. The example uses its own observation and source link. [Public products for the selected scan](https://odin-smr.org/api/products?day=2023-09-09&scanid=14205733121)
- The spectrum board shows spectrum 20 of the 33 Level 1 spectra for that same scan. It plots all 618 channels as six separate subband traces and uses `(LOFreq[0] + IFreqGrid[channel]) / 1e9` for the public calendar frequency axis. At tangent altitude 32.14 km, channel 570 shows 544.9 GHz and brightness temperature 232.9 K. The response identified release `pgfull-20261003-a` and manifest SHA-256 `2d9ba09511c80bc0a02b6402789121bed2d9c13748219df1f08bd1935724f2c2`. [Public Level 1 spectrum source](https://odin-smr.org/rest_api/v5/level1/2/14205733121/L1b/)
- The public JSON response hashes are `a7caf0971dfab265eef2c26a477797ffd7ee26e9a4fa401481faabe2b6427ed8` for products and `74da623fb63c6c512c62fc0195ca2da4ace810a300f6997a7dcb6ed953dc5c33` for spectra. The package SHA-256 is `04c46879c8a1d449ab521a0bc04fba30ac01e71f7954fc752b9d7e1fbdd37e2c`. Checks covered the coordinates of every scientific mark, all 46 temperature whiskers, native shape containment, 86 click actions and 927 editable layers. Twelve previews were rendered locally from the serialized native shapes and visually checked. The public source links supply the unrounded arrays.
