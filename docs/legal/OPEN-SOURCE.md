# Open-Source and Third-Party Notices

PerkPilot's own source code is licensed under the **MIT License** (see [`LICENSE`](../../LICENSE)), Copyright (c) 2026 PerkPilot contributors.

PerkPilot is built with the open-source software and open data listed below. Each component is the property of its respective authors and is used under its own license. Full license texts are included in each package's directory under `node_modules/` after installation, and at each project's homepage.

This list covers the direct dependencies declared in `package.json` as of December 9, 2026. Those packages have their own (transitive) dependencies, which are also under open-source licenses; a complete list can be produced with a tool such as `npx license-checker --production`. **Keep this file updated when dependencies change** (for example, when a UI library is added or swapped).

## 1. Runtime dependencies (shipped in the website and apps)

| Package | Version | License | Project |
|---|---|---|---|
| @capacitor/android | 9.1.1 | MIT | https://capacitorjs.com |
| @capacitor/core | 9.1.1 | MIT | https://capacitorjs.com |
| @capacitor/geolocation | 9.0.0 | MIT | https://github.com/ionic-team/capacitor-plugins |
| @capacitor/ios | 9.1.1 | MIT | https://capacitorjs.com |
| @capacitor/local-notifications | 9.0.0 | MIT | https://github.com/ionic-team/capacitor-plugins |
| @supabase/supabase-js | 2.120.0 | MIT | https://github.com/supabase/supabase-js |
| @fontsource-variable/inter | 5.3.1 | OFL-1.1 (font) | https://fontsource.org |
| @fontsource/source-serif-4 | 5.3.2 | OFL-1.1 (font) | https://fontsource.org |
| @hookform/resolvers | 7.0.12 | MIT | https://react-hook-form.com |
| @radix-ui/* (alert-dialog, checkbox, collapsible, dialog, dropdown-menu, label, popover, progress, select, slider, slot, switch, tabs, toggle-group, tooltip) | 1.x / 2.x | MIT | https://www.radix-ui.com |
| class-variance-authority | 0.7.1 | Apache-2.0 | https://cva.style |
| clsx | 2.1.1 | MIT | https://github.com/lukeed/clsx |
| maplibre-gl | 6.21.0 | BSD-3-Clause | https://maplibre.org |
| react-hook-form | 7.93.0 | MIT | https://react-hook-form.com |
| shadcn/ui (component source copied into src/components/ui, not a package) | n/a | MIT | https://ui.shadcn.com |
| tailwind-merge | 3.7.3 | MIT | https://github.com/dcastil/tailwind-merge |
| tailwindcss and @tailwindcss/vite | 4.3.5 | MIT | https://tailwindcss.com |
| tw-animate-css | 1.4.0 | MIT | https://github.com/Wombosvideo/tw-animate-css |
| lucide-react | 1.88.0 | ISC | https://lucide.dev |
| react | 19.3.1 | MIT | https://react.dev |
| react-dom | 19.3.1 | MIT | https://react.dev |
| react-router-dom | 7.18.7 | MIT | https://reactrouter.com |
| zod | 4.6.7 | MIT | https://zod.dev |

## 2. Development dependencies (used to build and test; not shipped)

| Package | Version | License |
|---|---|---|
| @capacitor/cli | 9.1.1 | MIT |
| @testing-library/react | 16.3.3 | MIT |
| @types/node | 26.6.11 | MIT |
| @types/react | 19.3.3 | MIT |
| @types/react-dom | 19.3.0 | MIT |
| @vitejs/plugin-react | 6.3.1 | MIT |
| axe-core | 4.14.1 | MPL-2.0 |
| jsdom | 31.0.1 | MIT |
| playwright | 1.63.0 | Apache-2.0 |
| tsx | 4.23.15 | MIT |
| typescript | 7.0.2 | Apache-2.0 |
| vite | 8.4.1 | MIT |
| vitest | 5.1.2 | MIT |

## 3. Data sources

### OpenStreetMap
Nearby-place results in "Stores near me" use data from **OpenStreetMap**, retrieved through the Overpass API.

> Map data © OpenStreetMap contributors. Available under the Open Database License (ODbL) 1.0. https://www.openstreetmap.org/copyright

The ODbL requires this attribution wherever OpenStreetMap data is displayed. If a derived database of OpenStreetMap data is publicly distributed, it must be offered under the ODbL. Use of the public Overpass API instances is subject to their usage policies.

### name-suggestion-index
The store catalog (`public/data/merchants.json`) is generated in part from the **name-suggestion-index** (https://github.com/osmlab/name-suggestion-index), licensed under the **BSD-3-Clause License**:

> Copyright (c) 2017, Bryan Housel. All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:
> 1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.
> 3. Neither the name of the copyright holder nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

(Verify the exact copyright line against the `LICENSE` file of the name-suggestion-index version used.)

### Credit card information
Card facts (fees, earn rates, credits) are compiled and paraphrased from public sources, mainly card issuers' official web pages; each card in `public/data/cards.json` lists its source URLs. Facts are not copyrightable, and no marketing text is copied. Card names and other marks belong to their owners (see [DISCLAIMER.md](DISCLAIMER.md)).

### Card pictures
Card pictures are not part of PerkPilot and are not stored in this repository. Each is the issuer's own public image, loaded by your browser straight from the issuer's website (the address list is `public/data/card-images.json`, limited to issuer and card-network domains) and used only to identify the card. The pictures and marks in them belong to their issuers; there is no affiliation or endorsement. Delete a card's entry to stop showing its picture.

### Icons
Icons are from **Lucide** (ISC License), https://lucide.dev.

### MapLibre GL JS and OpenFreeMap
The optional map (after you tap "Show map") is drawn with **MapLibre GL JS** (BSD-3-Clause, https://maplibre.org) using vector tiles from **OpenFreeMap** (https://openfreemap.org).

> © OpenMapTiles © OpenStreetMap contributors. OpenMapTiles schema (CC-BY 4.0); OpenStreetMap data under the ODbL 1.0.
