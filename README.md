<p align="center"><a href="https://freightkit.in/bo-planning/"><img src="docs/screenshots/bo-hero.svg" alt="FreightKit BO Planning System" width="900"></a></p>

<h1 align="center">FreightKit</h1>

<p align="center"><b>Daily back-order planning for manufacturers and distributors.</b><br>
Every morning, from the reports your ERP already exports: what to expedite, follow up or order — line by line.</p>

<p align="center"><a href="#bo-planning-system">Product</a> &nbsp;·&nbsp; <a href="#how-it-works">How it works</a> &nbsp;·&nbsp; <a href="#daily-bo-file">Daily BO file</a> &nbsp;·&nbsp; <a href="#security">Security</a> &nbsp;·&nbsp; <a href="#products-and-links">Products and links</a> &nbsp;·&nbsp; <a href="https://freightkit.in/contact/">Contact</a></p>

---

<a id="bo-planning-system"></a>
## BO Planning System

A private planning system for teams that manage open back orders every day. It reads the daily exports from your ERP, matches stock, transfers and production to every order line in ETA order, and tells each owner — production, foundries, outside processors, suppliers, receiving — what to do today. It suggests the remark for every line, prepares the request emails and gives back the day's BO file. The planner reviews and decides; the tool does the looking up.

| Without it | With BO Planning |
| --- | --- |
| The BO file rebuilt by hand and every line checked across several reports | The BO file and a first plan in seconds, from the same exports |
| Remarks typed by hand, some out of date | Remarks checked against today's data; true ones kept, a new one suggested for the rest |
| Shortages and late lines found too late | Every shortage becomes "place order"; late lines flagged against the customer ETA |
| Request emails put together one by one | Request lists by type and owner, ready to copy into an email |
| Know-how in a few people's heads | Routes, suppliers, lead times and wording kept as rules the team can edit |

<p align="center"><img src="docs/screenshots/bo-dashboard.svg" alt="BO Planning overview: today's actions by owner and plan status" width="900"><br><sub>Overview — what to do today, by owner. Illustration with sample data.</sub></p>

---

<a id="how-it-works"></a>
## How it works

<p align="center"><img src="docs/screenshots/bo-day-flow.svg" alt="Daily exports go into BO Planning, which returns actions, the daily BO file, requirements and analysis" width="900"></p>

1. **Add today's exports** — back-order report, stock, transfers and assembly file; each screen says which file it still needs.
2. **Yesterday carries over** — remarks, actions, special instructions, hot orders and manual item details.
3. **Supply goes to the earliest ETA first** — stock, transfers, production, outside processes and open orders; anything still missing becomes *place order*.
4. **Timing is checked against the customer ETA**, including production and transfer time, so late lines show up today.

---

<a id="daily-bo-file"></a>
## The daily BO file

<p align="center"><img src="docs/screenshots/bo-daily-file.svg" alt="Daily BO file with hot orders, new lines, kit material rows and planned lines highlighted" width="900"><br><sub>Rebuilt every morning from the ERP daily back-order report. Illustration with sample data.</sub></p>

- New lines added and closed lines removed — both listed separately with their remarks.
- Sorted by customer ETA, promise date, order status, allocation, order date and order line.
- Hot orders, today's new lines, kit material lines and planned lines highlighted.
- Item master and bill of materials built in, with add, change and delete.
- Downloaded in your own layout, or only the lines that changed.

---

## Network view

<p align="center"><img src="docs/screenshots/bo-network-map.svg" alt="Distribution network with invented warehouses: plan status and open transfers from the hub" width="900"><br><sub>Analysis → distribution network: every warehouse with its plan status and the open transfers from the hub. Click a warehouse or a state in the tool to filter everything. Illustration with invented warehouses and numbers.</sub></p>

| Tab | What you get |
| --- | --- |
| Today | One work list: every line with its status, what to do, who does it and the new remark; filters under each heading, saved views, Done ticks and a daily checklist |
| Item 360 | Everything about one item in one place: orders, stock, production stages, transfers and forecast; plus pivot tables of today's lines |
| Remarks | Each remark checked against today's data; edit it, mark hot orders, download the BO file in the team's own layout |
| New & closed | New and closed lines, what changed since yesterday, planned orders without allocation, and the tool compared with the team's file |
| Components | Stock of every production stage beside the need and the forecast, the jobs to add and a pivot table |
| Transfers | Open and late transfers, the order lines they serve, stock worth moving, and a transfer map |
| Work centers | Assembly and component schedules by work center, from back orders, forecast and stock targets |
| Requests & emails | Daily requests by type: warehouse change, substitute or alternative item, import item, split line, add to assembly, ETA and lead-time requests, items to buy |
| Checks | What needs a person: missing item details and data that does not agree between files |
| Reports | Charts by status, owner, region and customer, the network map, a vendor scorecard, jobs and material need |
| Settings | Routes, lead times, owners, warehouses, wording, item master and bill of materials, all editable by the team |

---

<a id="security"></a>
## Security and privacy

| Protection | How it works |
| --- | --- |
| Approved users only | Anyone can request an account; the admin approves or declines each request. Passwords are stored as one-way hashes, with lockout after repeated wrong attempts. |
| Files are planned in the browser | The day's files are opened and planned on the user's own computer. They are sent to the server only when work is saved: with Save work, or when a correction or rule is applied. |
| Encrypted saved work | Saved files, remarks and edits are encrypted on the server (AES-256-GCM) and opened only through that user's account. |
| Shared by the team | Rules, and files put in the team file store, are shared with all approved users. They are encrypted on the server too. |
| Encrypted product | The system ships encrypted with a new key on every build; the server hands the key only to signed-in, approved users. |
| Automatic sign-out | After one hour without activity (or 12 hours) the session ends and everything loaded is cleared. |
| Private source | The readable source, business rules and company files are not in this repository; only the encrypted bundle is. |

---

## Checked on real data

Built and tested with a real team's daily files, about 550 to 800 back-order lines a day.

| Check | Result |
| --- | --- |
| BO file rebuilt from the ERP daily report | Every data column the same as the team's own file, on all 788 lines (one day, November 2026) |
| Same plan as the planners' own remarks | About 2 in 3 lines on the day checked (659 lines, November 2026), about 3 in 4 by estimate after the fixes that followed. The rest were wording habits, data not in the files and real differences to decide |
| Time to plan a day | About 6 seconds for 580 lines on a laptop |
| Before each release | The new version is run on saved real files and every changed remark is compared with the version before |

**What it does not do:** it does not write to the ERP, does not send emails by itself, and is only as right as the files it gets. A planner checks the result.

---

<a id="products-and-links"></a>
## Products and links

| Product | What it does | Link |
| --- | --- | --- |
| **BO Planning System** | Daily back-order planning from your ERP reports (sign-in required) | [freightkit.in/bo-planning](https://freightkit.in/bo-planning/) |
| **Freight invoice review** | Freight quotes compared with invoices, each difference with its source row | [freightkit.in/document-process](https://freightkit.in/document-process/) |
| **Calculator builder** | 24 ready templates or your own inputs and formulas, with a live preview, a share link and code for a website | [freightkit.in/custom-calculator](https://freightkit.in/custom-calculator/) |
| **Custom planning systems** | Private tools like this one, built around your exports and rules | [freightkit.in/services](https://freightkit.in/services/) |
| **Bulk calculator** | Any number calculator on a whole Excel or CSV file, row by row, in the browser | [freightkit.in/tools/bulk-calculator](https://freightkit.in/tools/bulk-calculator/) |
| **Free calculators** | Freight, inventory, procurement and warehouse calculators with live results, charts, examples and definitions | [freightkit.in/tools](https://freightkit.in/tools/) |
| **Glossary** | 109 freight, customs and stock terms in simple English | [freightkit.in/glossary](https://freightkit.in/glossary/) |
| **What is changing** | Freight prices, customs and carbon rules with dates and sources | [freightkit.in/trends](https://freightkit.in/trends/) |

Every page of the website, with its link: **[links folder](links/)** (also as [links.csv](links/links.csv)).

---

<details>
<summary>For maintainers</summary>

```text
bo-planning/   BO Planning System: sign-in page and encrypted app.bundle
tools/         Calculators and file tools
assets/        Styles, scripts, images, vendor libraries
links/         Products and links (scripts/build-links-page.py)
docs/          Hosting notes and README images
scripts/       Site checks, links page, BO bundle and master builders
```

```bash
python scripts/check-site.py          # links, assets and SEO tags
python scripts/calculators.py         # rebuild calculator pages and the glossary (texts and examples: scripts/content.py, formulas: assets/js/calc.js, charts: assets/js/calc-view.js)
python scripts/build-links-page.py    # refresh links/
python scripts/build-bo-bundle.py     # rebuild the encrypted BO Planning bundle
```

The BO Planning source, rules, master data and customer files are never committed; only `bo-planning/app.bundle` is. Website: freightkit.in (Hostinger, `public_html`).

</details>

---

<a id="rights"></a>
<p align="center"><b>Want a planning system built around your own reports?</b> <a href="https://freightkit.in/contact/">Contact FreightKit</a></p>

<p align="center"><sub>© 2026 FreightKit. All rights reserved. Proprietary software: no licence is granted to use, copy, modify or distribute any part of this code, design or content.</sub></p>
