#!/usr/bin/env python3
"""Fields, notes, formulas and FAQs of every calculator page, in one place.

    python scripts/calculators.py            rewrite tools/<slug>/index.html from this file
    python scripts/calculators.py --check    only report pages that are out of date

The formulas themselves are in assets/js/calc.js (same slug, same field ids), charts in assets/js/calc-view.js.
Definitions, examples and reading help are in scripts/content.py; the glossary page is written from it too.
Keep existing field ids and defaults: saved inputs and share links depend on them.
"""
from pathlib import Path
import html
import json
import re
import sys

from content import GUIDE, TERMS

ROOT = Path(__file__).resolve().parents[1]
VERSION = '20270103'
CALCS = {}
E = lambda s: html.escape(str(s), quote=False)
Q = lambda s: html.escape(str(s), quote=True)


# ---------- field helpers ----------
def _wrap(id, label, unit, control, show='', help='', opt=False, wide=False, legacy=False):
    if unit.startswith('@'):
        small = f' <small data-u="{unit[1:]}"></small>'
    elif unit.startswith('$'):
        small = f' <small data-cur="{Q(unit[1:])}">(USD{E(unit[1:])})</small>'
    else:
        small = f' <small>({E(unit)})</small>' if unit else ''
    if opt:
        small += ' <small class="opt">optional</small>'
    attrs = (f' data-show="{Q(show)}"' if show else '')
    return (f'<div class="field{" wide" if wide else ""}"{attrs}><label for="{id}">{E(label)}{small}</label>{control}'
            + (f'<small class="hint">{E(help)}</small>' if help else '') + '</div>')


def num(id, label, value='', unit='', rule='', show='', help='', opt=False, wide=False):
    rule = (rule + (' opt' if opt else '')).strip()
    r = f' data-rule="{rule}"' if rule else ''
    return _wrap(id, label, unit, f'<input type="number" step="any" inputmode="decimal" id="{id}" value="{value}"{r}>', show, help, opt, wide)


def sel(id, label, options, default, show='', help='', wide=False, fill=None):
    f = f" data-fill='{json.dumps(fill)}'" if fill else ''
    body = ''
    for group in options:
        if isinstance(group, dict):
            for g, items in group.items():
                body += f'<optgroup label="{Q(g)}">' + ''.join(_opt(x, default) for x in items) + '</optgroup>'
        else:
            body += _opt(group, default)
    return _wrap(id, label, '', f'<select id="{id}"{f}>{body}</select>', show, help, False, wide)


def _opt(x, default):
    v, t = x if isinstance(x, tuple) else (x, x)
    return f'<option value="{Q(v)}"{" selected" if v == default else ""}>{E(t)}</option>'


def text(id, label, value='', placeholder='', show='', help='', opt=False, wide=False, kind='text'):
    r = ' data-rule="opt"' if opt else ''
    return _wrap(id, label, '', f'<input type="{kind}" id="{id}" value="{Q(value)}" placeholder="{Q(placeholder)}"{r}>', show, help, opt, wide)


def area(id, label, value='', placeholder='', show='', help='', opt=False, rows=3):
    r = ' data-rule="opt"' if opt else ''
    return _wrap(id, label, '', f'<textarea id="{id}" rows="{rows}" placeholder="{Q(placeholder)}"{r}>{E(value)}</textarea>', show, help, opt, True)


def head(title, show=''):
    return f'<h2 class="fhead"{f" data-show={chr(34)}{Q(show)}{chr(34)}" if show else ""}>{E(title)}</h2>'


def more(title, *fields):
    """Extra options, closed until the user opens them."""
    return f'<details class="more"><summary>{E(title)}</summary><div class="fgrid">{"".join(fields)}</div></details>'


DIM = [('cm', 'Centimetres (cm)'), ('mm', 'Millimetres (mm)'), ('m', 'Metres (m)'), ('in', 'Inches (in)'), ('ft', 'Feet (ft)')]
WT = [('kg', 'Kilograms (kg)'), ('lb', 'Pounds (lb)')]
YESNO = [('no', 'No'), ('yes', 'Yes')]
PER = [('day', 'Per day'), ('week', 'Per week'), ('month', 'Per month')]
dimunit = lambda d='cm': sel('dimunit', 'Size unit', DIM, d)
wtunit = lambda d='kg': sel('wtunit', 'Weight unit', WT, d)


def calc(slug, card, fields, note, formula, faqs, desc=None, example=None):
    CALCS[slug] = dict(card=card, fields=fields, note=note, formula=formula, faqs=faqs, desc=desc, example=example)


# ==================== Freight & cargo ====================
calc('volumetric-weight', 'Volumetric, actual and chargeable weight, with any divisor and rounding.', [
    dimunit(), wtunit(),
    num('length', 'Length per carton', 50, '@dimunit', 'pos'), num('width', 'Width per carton', 40, '@dimunit', 'pos'),
    num('height', 'Height per carton', 30, '@dimunit', 'pos'), num('qty', 'Number of cartons', 10, '', 'pos int'),
    num('actual', 'Actual gross weight', 120, '@wtunit'),
    sel('acttype', 'This weight is for', [('total', 'The whole shipment'), ('each', 'One carton')], 'total'),
    sel('divisor', 'Divisor (cm³ per kg)', [('6000', '6000 – air cargo'), ('5000', '5000 – express courier'), ('4000', '4000 – some road / economy'), ('3000', '3000 – road, 333 kg per CBM'), ('1000', '1000 – sea, 1 tonne per CBM'), ('custom', 'Other…')], '6000'),
    num('customdiv', 'Your divisor', 6000, 'cm³/kg', 'pos', show='divisor=custom'),
    sel('round', 'Round chargeable weight up to', [('0', 'No rounding'), ('0.5', 'Next 0.5 kg (usual for air)'), ('1', 'Next 1 kg')], '0'),
    area('more', 'More carton sizes', placeholder='60, 40, 35, 5\n30, 25, 20, 20', opt=True, help='One size per line: length, width, height, quantity. Same unit as above.'),
], 'The divisor and the rounding rule come from your carrier or contract. Air cargo normally uses 6000 and express couriers 5000.',
    'Volumetric weight (kg) = L × W × H (cm) × cartons ÷ divisor. Chargeable weight = the higher of actual and volumetric weight, then rounded if you choose a rounding rule.',
    [('Which divisor should I use?', 'Use the one in your quote. 6000 is normal for air cargo (1 CBM = 166.67 kg) and 5000 for express couriers (1 CBM = 200 kg). Some carriers agree other values.'),
     ('My shipment has different carton sizes. What do I do?', 'Put the first size in the boxes and add the others under "More carton sizes", one per line. Enter the actual weight for the whole shipment.'),
     ('Why am I charged more than the scale weight?', 'Light, bulky cargo fills the aircraft before it reaches the weight limit, so carriers bill the space it takes.')],
    'Work out volumetric and chargeable weight for one or many carton sizes, in cm or inches, with any divisor and rounding rule.')

calc('cbm-calculator', 'Cubic metres and cubic feet for one or many carton sizes.', [
    dimunit(), num('qty', 'Quantity', 5, 'cartons', 'pos int'),
    num('length', 'Length', 120, '@dimunit', 'pos'), num('width', 'Width', 80, '@dimunit', 'pos'), num('height', 'Height', 100, '@dimunit', 'pos'),
    num('wteach', 'Weight of one carton', '', '@wtunit', 'pos', opt=True), wtunit(),
    area('more', 'More carton sizes', placeholder='60, 40, 35, 5\n30, 25, 20, 20, 8', opt=True, help='One size per line: length, width, height, quantity and, if you like, weight per carton.'),
], 'Measure the outside of the packed carton, including any bulge, handles or pallet.',
    'CBM = L × W × H (in metres) × quantity. In centimetres: L × W × H × quantity ÷ 1,000,000. 1 CBM = 35.3147 ft³.',
    [('How many CBM fit in a container?', "Inside volume is about 33 CBM for a 20' container, 67 CBM for a 40' and 76 CBM for a 40' high cube. Loose cartons rarely fill it all: plan on roughly 25–28, 55–58 and 65–68 CBM."),
     ('What is W/M?', 'Weight or measure. LCL sea freight is billed on the higher of cubic metres and tonnes. Enter the carton weight to see it.'),
     ('Can I use inches or feet?', 'Yes. Choose the size unit at the top; the answer is shown in CBM and cubic feet.')],
    'Calculate cubic metres (CBM) and cubic feet from carton sizes in cm, mm, inches or feet, for one or many carton sizes, with container share.')

BOXES = [('20ft', "20' standard"), ('40ft', "40' standard"), ('40HC', "40' high cube"), ('45HC', "45' high cube"), ('40RF', "40' high-cube reefer"), ('custom', 'My own space (truck, room)…')]
calc('container-load', 'Cartons per container by space and weight, and containers needed.', [
    sel('ctype', 'Container', BOXES, '40HC'), dimunit(),
    num('bl', 'Inside length', 700, '@dimunit', 'pos', show='ctype=custom'), num('bw', 'Inside width', 240, '@dimunit', 'pos', show='ctype=custom'), num('bh', 'Inside height', 240, '@dimunit', 'pos', show='ctype=custom'),
    num('cl', 'Carton length', 50, '@dimunit', 'pos'), num('cw', 'Carton width', 40, '@dimunit', 'pos'), num('ch', 'Carton height', 30, '@dimunit', 'pos'),
    num('maxh', 'Maximum stack height', 180, '@dimunit', 'pos', opt=True, help='Leave empty to use the full inside height.'),
    sel('tilt', 'Can cartons be turned on their side?', [('up', 'No, keep upright'), ('any', 'Yes, any side down')], 'up'),
    num('need', 'Cartons to ship', '', '', 'pos int', opt=True, help='Shows how many containers you need.'),
    num('wteach', 'Weight of one carton', '', '@wtunit', 'pos', opt=True), wtunit(),
    num('payload', 'Maximum cargo weight', '', '@wtunit', 'pos', opt=True, help='Leave empty for a typical limit. Road limits are often lower.'),
], 'Inside sizes and weight limits are typical figures and differ by container. The plan assumes one carton size, loose loaded, without pallets, dunnage or door clearance.',
    'Cartons per layer = the best of straight, turned and mixed floor patterns. Cartons = per layer × full layers, limited by maximum cargo weight ÷ carton weight.',
    [('Why is the real load lower?', 'Pallets, packing gaps, bulging cartons, weight spread and door height all take space. Many teams plan at 85–90% of the calculated number.'),
     ('Which weight limits are used?', "Typical maximum cargo weights: 28,200 kg for a 20', 27,600 kg for a 40', 26,300 kg for a 40' high cube, 26,500 kg for a 45' high cube and 29,600 kg for a 40' reefer. The limit on the container door plate and local road limits come first."),
     ('Can I use it for a truck?', 'Yes. Choose "My own space" and enter the inside length, width and height.')],
    'Estimate how many cartons fit in a 20ft, 40ft, high-cube, 45ft or reefer container by space and weight, and how many containers you need.')

PALLETS = [('custom', 'Enter my own size'), ('iso', '120 × 100 cm (ISO / India / UK)'), ('eur', '120 × 80 cm (Euro)'), ('gma', '48 × 40 in (USA)'), ('asia', '110 × 110 cm (Asia)'), ('au', '116.5 × 116.5 cm (Australia)')]
calc('cartons-per-pallet', 'Cartons per layer and pallet, with mixed patterns and weight limit.', [
    sel('ppreset', 'Pallet size', PALLETS, 'custom', fill={'iso': {'pl': 120, 'pw': 100}, 'eur': {'pl': 120, 'pw': 80}, 'gma': {'pl': 121.92, 'pw': 101.6}, 'asia': {'pl': 110, 'pw': 110}, 'au': {'pl': 116.5, 'pw': 116.5}}, help='Choosing a size fills the two boxes below.'), dimunit(),
    num('pl', 'Pallet length', 120, '@dimunit', 'pos'), num('pw', 'Pallet width', 100, '@dimunit', 'pos'),
    num('cl', 'Carton length', 40, '@dimunit', 'pos'), num('cw', 'Carton width', 30, '@dimunit', 'pos'), num('ch', 'Carton height', 25, '@dimunit', 'pos'),
    num('maxh', 'Maximum loaded height', 150, '@dimunit', 'pos', help='Including the pallet itself.'), num('palletheight', 'Pallet height', 15, '@dimunit'),
    num('overhang', 'Overhang allowed on each side', '', '@dimunit', '', opt=True),
    num('need', 'Cartons to ship', '', '', 'pos int', opt=True, help='Shows how many pallets you need.'),
    num('wteach', 'Weight of one carton', '', '@wtunit', 'pos', opt=True), num('maxload', 'Maximum load on the pallet', '', '@wtunit', 'pos', opt=True),
    num('palletwt', 'Empty pallet weight', '', '@wtunit', '', opt=True), wtunit(),
], 'Cartons stay upright. Straight, turned and two-block mixed patterns are compared; a specialist packing program may find a slightly better pattern. Check stability and carton strength before stacking.',
    'Height for cartons = maximum loaded height − pallet height. Cartons = best pattern per layer × full layers, limited by maximum load ÷ carton weight.',
    [('Does the height include the pallet?', 'Yes. Enter the total loaded height; the calculator takes off the pallet height.'),
     ('What is a mixed pattern?', 'Part of the layer is laid straight and part is turned by 90°. It often fits more: 40 × 30 cm cartons on a 120 × 100 cm pallet give 10 per layer mixed and 9 when all face the same way.'),
     ('Is overhang a good idea?', 'Usually not. Cartons that hang over the edge lose strength and can be damaged or refused.')],
    'Work out cartons per layer and per pallet for standard or custom pallets, including mixed patterns, weight limit and pallets needed.')

calc('freight-class', 'US LTL freight class from density, in inches or centimetres.', [
    sel('sys', 'Units', [('us', 'Inches and pounds'), ('metric', 'Centimetres and kilograms')], 'us'), num('qty', 'Number of pieces', 1, '', 'pos int'),
    num('length', 'Length', 48, '@sys:in|cm', 'pos'), num('width', 'Width', 40, '@sys:in|cm', 'pos'), num('height', 'Height', 48, '@sys:in|cm', 'pos', help='Include the pallet.'),
    num('weight', 'Weight', 500, '@sys:lb|kg', 'pos'), sel('acttype', 'This weight is for', [('total', 'All pieces together'), ('each', 'One piece')], 'total'),
], 'This is a density guide on the 13-step scale used in the NMFC since July 2025. The actual class depends on the NMFC item and can change with handling, stowability or liability. Confirm with the carrier or NMFTA ClassIT+ before shipping.',
    'Density (lb/ft³) = weight (lb) ÷ [L × W × H (in) × pieces ÷ 1,728]. The class is read from the density scale.',
    [('Is this the official class?', 'No. Density decides the class for many goods, but some NMFC items have their own rules.'),
     ('How can I get a lower class?', 'Raise the density: use smaller cartons, less empty space or a lower pallet height. The result shows how much volume you would need to remove.')],
    'Estimate US LTL freight class from shipment density on the current 13-step scale, in inches and pounds or centimetres and kilograms.')

# ==================== Freight & transport ====================
calc('demurrage-detention', 'Demurrage and detention with free days and stepped rates.', [
    sel('basis', 'How the carrier charges', [('separate', 'Demurrage and detention separately'), ('combined', 'One combined free time and rate')], 'separate', wide=True),
    num('containers', 'Containers', 2, '', 'pos int'), sel('ratemode', 'Daily rate', [('flat', 'Same rate every day'), ('tiered', 'Rate goes up in steps')], 'flat'),
    num('used', 'Days at the port', 12, 'days', 'int'), num('free', 'Free days', 7, 'days', 'int', help='At the port, or in total when combined.'),
    num('dem', 'Demurrage rate', 75, '$/day', show='ratemode=flat', help='Or the combined rate.'),
    text('demtiers', 'Demurrage rate steps', '5:75, 5:120, rest:200', show='ratemode=tiered', help='days:rate, counted after free time.'),
    num('usedoff', 'Days outside the port', 5, 'days', 'int', help='From gate-out to empty return.'), num('detfree', 'Detention free days', 0, 'days', 'int', show='basis=separate'),
    num('det', 'Detention rate', 50, '$/day', show='basis=separate;ratemode=flat'),
    text('dettiers', 'Detention rate steps', '5:50, rest:90', show='basis=separate;ratemode=tiered', help='days:rate, counted after free time.'),
], 'Carriers count days differently: calendar or working days, and with or without the discharge or return day. Check the tariff for your port.',
    'Chargeable days = days used − free days (never below zero). Charge = chargeable days × daily rate × containers. With steps, each block of days uses its own rate.',
    [('What is the difference?', 'Demurrage is for a full container staying inside the port too long. Detention is for keeping the carrier’s container outside the port too long.'),
     ('How do I enter steps?', 'Write days:rate. For example 5:75, 5:120, rest:200 means 75 a day for the first 5 chargeable days, 120 for the next 5 and 200 after that.')],
    'Estimate demurrage and detention charges with free days, flat or stepped daily rates, and separate or combined free time.')

calc('freight-cost-per-kg', 'Freight cost per kg, lb, tonne, CBM and unit.', [
    num('cost', 'Total freight cost', 1850, '$'), wtunit(), num('weight', 'Weight', 850, '@wtunit', 'pos', help='Use the chargeable weight when comparing carriers.'),
    num('units', 'Units', 4000, 'pieces', 'pos int', opt=True), num('cbm', 'Volume', '', 'CBM', 'pos', opt=True), num('goods', 'Goods value', '', '$', 'pos', opt=True),
], 'Include every charge in the total (fuel, security, handling, delivery), or leave the same ones out for every carrier you compare.',
    'Cost per kg = total cost ÷ weight. Cost per unit = total cost ÷ units. Freight share = total cost ÷ goods value.',
    [('Chargeable or actual weight?', 'Use chargeable weight to compare carrier rates, and actual weight to see what each kilo of product costs to move.'),
     ('What is freight as a % of goods value?', 'It shows how much freight adds to the product. A high share is a sign to look at consolidation, sea freight or packing.')],
    'Work out freight cost per kg, lb, tonne, CBM and unit, and freight as a share of goods value.')

calc('air-vs-sea', 'Air or sea after counting the value of time.', [
    num('airrate', 'Air rate', 4.5, '$/kg'), num('airwt', 'Air chargeable weight', 500, 'kg'), num('airother', 'Other air charges', '', '$', opt=True), num('airdays', 'Air transit', 6, 'days', 'int'),
    num('seacost', 'Sea freight quote', 1800, '$'), num('seaother', 'Other sea charges', '', '$', opt=True), num('seadays', 'Sea transit', 32, 'days', 'int'),
    sel('valmethod', 'Value of one day', [('direct', 'I know the amount'), ('cargo', 'Work it out from cargo value')], 'direct'),
    num('dailyvalue', 'Value per day', 150, '$/day', show='valmethod=direct', help='For example lost sales or a line stoppage.'),
    num('cargoval', 'Cargo value', 50000, '$', show='valmethod=cargo'), num('carryrate', 'Yearly cost of holding stock', 20, '%', show='valmethod=cargo'),
], 'Compare door to door: include pickup, handling, documents, customs and delivery on both sides. Risk and reliability are not in the number.',
    'Time value = days saved × value per day. Air is lower when air cost − sea cost is less than the time value. From cargo value: value per day = cargo value × yearly holding % ÷ 365.',
    [('When is air worth it?', 'When the days saved are worth more than the extra freight: urgent orders, high-value goods, short seasons or a production stop.'),
     ('Which value per day should I use?', 'For normal stock use the cargo value method. For a stoppage or lost sale, enter the real daily loss.')],
    'Compare air and sea freight cost, including the value of the transit days saved, and see when air pays off.')

calc('lcl-vs-fcl', 'LCL or FCL, with break-even volume and containers needed.', [
    num('cbm', 'Volume', 18, 'CBM', 'pos'), num('tonnes', 'Weight', '', 'tonnes', '', opt=True, help='LCL is billed on the higher of CBM and tonnes.'),
    num('lclrate', 'LCL rate', 65, '$/CBM'), num('lclmin', 'LCL minimum charge', 350, '$'), num('lclfixed', 'Other LCL charges', '', '$', opt=True, help='CFS, documents, delivery.'),
    sel('fcltype', 'FCL container', [('20ft', "20' standard"), ('40ft', "40' standard"), ('40HC', "40' high cube")], '20ft'),
    num('fclrate', 'FCL rate per container', 2200, '$'), num('fclfixed', 'Other FCL charges per container', '', '$', opt=True, help='THC, documents, haulage.'),
    num('usable', 'Usable space per container', '', 'CBM', 'pos', opt=True, help='Leave empty for 28, 58 or 68 CBM.'),
], 'Enter the full cost on both sides. LCL often looks low on the sea rate but adds CFS and destination charges.',
    'LCL = higher of the minimum and rate × (higher of CBM and tonnes) + other charges. FCL = containers needed × (rate + other charges). Break-even CBM = (FCL cost − LCL other charges) ÷ LCL rate.',
    [('At what volume does FCL win?', 'There is no fixed number; many lanes change over somewhere around 13–18 CBM. The result shows the break-even for your own rates.'),
     ('Is cost the only reason?', 'No. FCL is handled less and is often faster. LCL lets you ship smaller amounts more often.')],
    'Compare LCL and FCL cost for your volume and weight, with break-even volume, extra charges and containers needed.')

calc('cargo-insurance', 'Insured value and premium, with minimum premium and tax.', [
    num('value', 'Cargo value', 25000, '$'), num('freight', 'Freight', 1800, '$'), num('rate', 'Premium rate', 0.35, '%', 'max:100'), num('addpct', 'Extra cover on top', 10, '%'),
    sel('method', 'Insured value based on', [('simple', 'Cargo + freight'), ('cif', 'Full CIF (premium included)')], 'simple'),
    num('minprem', 'Minimum premium', '', '$', opt=True), num('taxrate', 'Tax on premium', '', '%', 'max:100', opt=True),
], 'The rate depends on the goods, route, packing and cover (for example ICC A, B or C). Your insurer’s quote decides.',
    'Insured value = (cargo + freight) × (1 + extra %). Premium = insured value × rate. With full CIF: CIF = (cargo + freight) ÷ (1 − rate × (1 + extra %)).',
    [('Why add 10%?', 'CIF plus 10% is the usual cover. The extra pays for costs and lost profit if the goods do not arrive.'),
     ('What is the difference between the two methods?', 'Full CIF also insures the premium itself. The difference is small at normal rates, but some letters of credit ask for it.')],
    'Estimate insured value and cargo insurance premium from cargo value, freight, rate and extra cover, with minimum premium and tax.')

calc('parcel-dim-weight', 'Courier billable weight in kg or lb, with carrier rounding.', [
    sel('sys', 'Units', [('metric', 'Centimetres and kilograms'), ('us', 'Inches and pounds')], 'metric', fill={'us': {'rounddim': 'up', 'roundwt': '1'}, 'metric': {'rounddim': 'none', 'roundwt': '0'}}), num('qty', 'Parcels', 1, '', 'pos int'),
    num('length', 'Length', 40, '@sys:cm|in', 'pos'), num('width', 'Width', 30, '@sys:cm|in', 'pos'), num('height', 'Height', 25, '@sys:cm|in', 'pos'), num('actual', 'Actual weight of one parcel', 3, '@sys:kg|lb'),
    sel('divisor', 'Divisor (cm³ per kg)', [('5000', '5000 – most express couriers'), ('6000', '6000 – some economy services'), ('4000', '4000 – some domestic services'), ('custom', 'Other…')], '5000', show='sys=metric'),
    sel('divus', 'Divisor (in³ per lb)', [('139', '139 – FedEx / UPS daily rates'), ('166', '166 – UPS retail counter'), ('custom', 'Other…')], '139', show='sys=us'),
    num('customdiv', 'Your divisor', 5000, '', 'pos', show='divisor=custom;sys=metric|divus=custom;sys=us'),
    sel('rounddim', 'Round each side', [('none', 'No rounding'), ('up', 'Up to a whole cm / inch')], 'none'),
    sel('roundwt', 'Round billable weight up to', [('0', 'No rounding'), ('0.5', 'Next 0.5'), ('1', 'Next whole kg / lb')], '0'),
], 'FedEx and UPS round every side up to the next whole inch since August 2025. Choosing inches and pounds sets this for you. Check the divisor and rounding in your own agreement.',
    'DIM weight = L × W × H ÷ divisor. Billable weight = the higher of DIM and actual weight, rounded up as the courier does.',
    [('Why is the DIM weight higher than the scale?', 'The parcel is large for its weight, so the courier bills the space it takes. A smaller box often lowers the price.'),
     ('Which divisor applies to me?', 'It is in your rate card or contract. 5000 cm³/kg is common for express; 139 in³/lb is common in the USA.')],
    'Calculate dimensional (DIM) and billable parcel weight in cm/kg or inches/lb, with courier divisors and rounding rules.')

calc('shipment-consolidation', 'Saving from combining shipments, after extra costs.', [
    num('shipments', 'Separate shipments', 4, '', 'pos int'), num('costeach', 'Cost of each', 450, '$'), num('combined', 'Cost of one combined shipment', 1200, '$'),
    num('extra', 'Extra handling or storage', '', '$', opt=True), num('delaydays', 'Days goods wait', '', 'days', '', opt=True), num('delaycost', 'Cost of one day waiting', '', '$/day', '', opt=True),
    num('peryear', 'How many times a year', '', '', 'pos int', opt=True),
], 'Count the cost of waiting too. Goods that are ready first have to wait for the last ones.',
    'Separate cost = shipments × cost each. Saving = separate cost − (combined cost + extra handling + waiting days × cost per day).',
    [('When does consolidation work?', 'When shipments share an origin and destination, are ready at about the same time, and each one pays minimum charges on its own.')],
    'Compare separate shipments with one combined shipment, including handling, waiting cost and yearly saving.')

calc('transport-cost-per-delivery', 'Cost per delivery from fixed, fuel and distance costs.', [
    num('fixed', 'Fixed cost per month', 18000, '$', help='Vehicles, drivers, insurance, parking.'), num('deliveries', 'Deliveries per month', 600, '', 'pos int'),
    sel('varmode', 'Variable cost', [('delivery', 'I know it per delivery'), ('distance', 'Work it out from distance and fuel')], 'delivery'),
    num('variable', 'Variable cost per delivery', 12, '$', show='varmode=delivery'),
    num('km', 'Distance per delivery', 15, 'km', '', show='varmode=distance'), num('fuelprice', 'Fuel price per litre', 1.2, '$', '', show='varmode=distance'), num('kmperl', 'Distance per litre', 8, 'km', 'pos', show='varmode=distance'),
    num('otherkm', 'Tyres, service, tolls per km', '', '$', '', show='varmode=distance', opt=True),
    num('failed', 'Failed deliveries', '', '%', 'under:100', opt=True), num('items', 'Items per delivery', '', '', 'pos', opt=True),
], 'Use the same month for costs and deliveries. For miles and gallons, enter price per gallon and miles per gallon, and read km as miles.',
    'Cost per delivery = fixed cost ÷ deliveries + variable cost. By distance: variable cost = distance × (fuel price ÷ distance per litre + other cost per km).',
    [('Why is my cost per delivery high?', 'Usually too few deliveries for the fixed cost. More drops per route lower it faster than cheaper fuel.'),
     ('Why look at successful deliveries?', 'A failed drop costs the same as a good one. The cost per successful delivery shows the real price.')],
    'Work out transport cost per delivery from fixed cost, distance, fuel and failed deliveries.')

MODES = [('road', 'Truck'), ('rail', 'Rail'), ('sea', 'Deep-sea container ship'), ('shortsea', 'Short-sea ship'), ('barge', 'Inland barge'), ('air', 'Air, long haul'), ('airmed', 'Air, medium haul'), ('airshort', 'Air, short haul')]


def leg(i, mode, dist):
    s = '' if i == 1 else str(i)
    show = '' if i == 1 else ('legs=2,3' if i == 2 else 'legs=3')
    return [head(f'Leg {i}', show or 'legs=2,3'), sel('mode' + s, 'Transport', MODES, mode, show=show), num('distance' + s, 'Distance', dist, '@distunit', 'pos', show=show),
            num('factor' + s, 'Own CO₂ factor', '' if i > 1 else 0, 'g per tonne-km', '', show=show, opt=True, help='Leave empty or 0 for the standard factor.')]


calc('shipment-co2', 'CO₂ per shipment, with up to three legs.', [
    num('weight', 'Cargo weight', 5, '@wtunit', 'pos'), sel('wtunit', 'Weight unit', [('t', 'Tonnes (t)'), ('kg', 'Kilograms (kg)'), ('lb', 'Pounds (lb)')], 't'),
    sel('distunit', 'Distance unit', [('km', 'Kilometres (km)'), ('mi', 'Miles (mi)'), ('nm', 'Nautical miles (nm)')], 'km'), sel('legs', 'Route', [('1', 'One leg'), ('2', 'Two legs'), ('3', 'Three legs')], '1'),
    *leg(1, 'road', 2000), *leg(2, 'sea', 8000), *leg(3, 'road', 150),
], 'A first estimate, not a report figure. The standard factors are averages from the Cefic/ECTA freight guideline (2011); short and medium-haul air come from the WRI/WBCSD values it lists. They cover fuel burned, not fuel production. For official reporting use your carrier’s figures or the current GLEC Framework.',
    'CO₂ (kg) = distance (km) × weight (tonnes) × factor (g per tonne-km) ÷ 1,000, added up over the legs. Factors: truck 62, rail 22, inland barge 31, short-sea 16, deep-sea 8, air 602 long, 800 medium and 1,580 short haul.',
    [('How much more does air produce?', 'With these averages, long-haul air is about 75 times deep-sea shipping and 10 times trucking for each tonne-km.'),
     ('When should I use my own factor?', 'When the carrier gives you one, or when the truck is far from the average: part loads and refrigerated trucks are higher.')],
    'Estimate CO₂ for road, rail, sea, barge and air freight, for up to three legs, with standard or your own factors.')

# ==================== Costs & conversion ====================
calc('landed-cost', 'Landed cost per unit, with duty, tax and selling price.', [
    num('product', 'Product cost', 8000, '$'), num('units', 'Units', 4000, '', 'pos int'), num('freight', 'Freight', 1800, '$'), num('insurance', 'Insurance', 95, '$'),
    num('dutyrate', 'Duty rate', 6.5, '%', 'max:1000'), sel('dutybase', 'Duty is charged on', [('cif', 'Product + freight + insurance (CIF)'), ('fob', 'Product only (FOB, for example USA)')], 'cif'),
    num('other', 'Other charges', 450, '$', help='Clearance, port, delivery, handling.'), num('taxrate', 'Import VAT / GST', '', '%', 'max:100', opt=True),
    sel('taxback', 'Can you claim the tax back?', [('yes', 'Yes, leave it out'), ('no', 'No, include it')], 'yes'), num('margin', 'Target profit margin', '', '%', 'under:100', opt=True, help='Shows the selling price you need.'),
], 'Freight and other charges are shared equally over all units. For a mixed shipment, split them by volume, weight or value first.',
    'Landed cost = product + freight + insurance + duty + other charges (+ tax if you cannot claim it back). Per unit = landed cost ÷ units. Selling price = cost per unit ÷ (1 − margin).',
    [('Should VAT or GST be included?', 'Only if you cannot claim it back. Most registered businesses can, so it is a cash-flow item and not a cost.'),
     ('CIF or FOB for duty?', 'India, the EU, the UK and the UAE use a value that includes freight and insurance. The USA, Canada and Australia use the goods value without international freight.')],
    'Calculate landed cost per unit from product, freight, insurance, duty, tax and other charges, with cost breakdown and target selling price.')

calc('customs-duty-estimator', 'Duty, surcharge, VAT/GST and total import charges.', [
    sel('preset', 'Set up the method for', [('none', 'My own settings'), ('in', 'India (CIF, 10% surcharge on duty, IGST)'), ('eu', 'European Union (CIF, VAT)'), ('uk', 'United Kingdom (CIF, VAT)'), ('ae', 'UAE (CIF, VAT)'), ('us', 'USA (FOB, no VAT)'), ('ca', 'Canada (FOB, GST)'), ('au', 'Australia (FOB, GST)')], 'none', wide=True,
        fill={'in': {'dutybase': 'cif', 'surcharge': 10, 'vatbase': 'cif_duty', 'vatrate': 18}, 'eu': {'dutybase': 'cif', 'surcharge': '', 'vatbase': 'cif_duty', 'vatrate': 21}, 'uk': {'dutybase': 'cif', 'surcharge': '', 'vatbase': 'cif_duty', 'vatrate': 20}, 'ae': {'dutybase': 'cif', 'surcharge': '', 'vatbase': 'cif_duty', 'vatrate': 5}, 'us': {'dutybase': 'fob', 'surcharge': '', 'vatbase': 'cif_duty', 'vatrate': 0}, 'ca': {'dutybase': 'fob', 'surcharge': '', 'vatbase': 'fob_duty', 'vatrate': 5}, 'au': {'dutybase': 'fob', 'surcharge': '', 'vatbase': 'cif_duty', 'vatrate': 10}},
        help='Sets the calculation method and a common tax rate. You still enter the duty rate for your HS code, and check the tax rate.'),
    num('value', 'Goods value', 10000, '$'), num('freight', 'International freight', 1500, '$'), num('insurance', 'Insurance', 80, '$'), num('clearance', 'Clearance and other fees', 120, '$'),
    num('dutyrate', 'Duty rate', 5, '%', 'max:1000'), sel('dutybase', 'Duty is charged on', [('cif', 'Goods + freight + insurance (CIF)'), ('fob', 'Goods only (FOB)')], 'cif'),
    num('surcharge', 'Surcharge on the duty', '', '% of duty', 'max:1000', opt=True), num('extraduty', 'Additional duty', '', '% of customs value', 'max:1000', opt=True, help='For example anti-dumping duty.'),
    num('vatrate', 'Import VAT / GST rate', 18, '%', 'max:100'), sel('vatbase', 'Tax is charged on', [('cif_duty', 'CIF + duty'), ('cif', 'CIF only'), ('fob_duty', 'Goods value + duty'), ('cif_duty_fee', 'CIF + duty + clearance fees')], 'cif_duty'),
], 'An estimate only. Duty depends on the HS code, country of origin, trade agreements and the date. Some countries add other charges (for example processing fees in the USA). Confirm with a customs broker or the official tariff.',
    'Customs value = goods (+ freight + insurance if CIF). Duty = customs value × rate, plus any surcharge and additional duty. Tax = tax base × tax rate. To pay = duty + tax + clearance.',
    [('Where do I find my duty rate?', 'Look up the HS code in the official tariff of the importing country, or ask your customs broker.'),
     ('Are the country settings exact?', 'They set the usual method: what duty and tax are charged on. Rates, exemptions and special duties change, so check them every time.')],
    'Estimate customs duty, surcharges, import VAT or GST and total charges, with calculation methods for India, EU, UK, UAE, USA, Canada and Australia.')

U = {'Weight': ['g', 'kg', ('tonne', 'tonne (metric)'), 'oz', 'lb', 'US ton (short)', 'UK ton (long)'], 'Length': ['mm', 'cm', 'm', 'km', 'inch', 'ft', 'yard', 'mile', 'nautical mile'], 'Area': ['cm²', 'm²', 'in²', 'ft²'],
     'Volume': ['cm³', 'litre', ('CBM', 'CBM (m³)'), 'in³', 'ft³', 'US gallon', 'UK gallon'], 'Density': ['kg/m³', 'lb/ft³'], 'Pressure': ['kPa', 'bar', 'psi', 'kg/m² load'], 'Speed': ['km/h', 'mph', 'knot'], 'Temperature': ['°C', '°F', 'K']}
calc('unit-converter', 'Weight, length, area, volume, density, pressure, speed, temperature.', [
    num('value', 'Value', 100, '', 'any'), sel('from', 'From', [U], 'kg'), sel('to', 'To', [U], 'lb'),
    '<div class="field swap"><button class="btn secondary" type="button" data-swap="from,to">⇄ Swap units</button></div>',
], 'Exact conversion factors are used (1 lb = 0.45359237 kg, 1 inch = 2.54 cm, 1 ft³ = 0.028316846592 m³).',
    'Value in the new unit = value × factor of the first unit ÷ factor of the second unit. Temperature also shifts the zero point.',
    [('Can I turn kg into CBM?', 'Not directly: weight and volume are different things. Use the volumetric weight calculator with a divisor, or multiply volume by density.'),
     ('Which ton is which?', 'A metric tonne is 1,000 kg, a US short ton is 2,000 lb (907.18 kg) and a UK long ton is 2,240 lb (1,016.05 kg).')],
    'Convert weight, length, area, volume, density, pressure, speed and temperature units used in logistics, with exact factors.')

# ==================== Inventory & performance ====================
calc('eoq', 'Best order quantity, with pack size, MOQ and yearly cost.', [
    num('demand', 'Yearly demand', 12000, 'units', 'pos'), num('ordercost', 'Cost of placing one order', 85, '$', 'pos'),
    sel('holdmode', 'Holding cost', [('unit', 'Amount per unit per year'), ('pct', '% of unit cost per year')], 'unit'),
    num('holding', 'Holding cost per unit per year', 2.4, '$', 'pos', show='holdmode=unit'), num('unitcost', 'Unit cost', 12, '$', 'pos', show='holdmode=pct'), num('holdpct', 'Yearly holding rate', 20, '%', 'pos', show='holdmode=pct'),
    num('pack', 'Pack size', '', 'units', 'pos int', opt=True, help='Orders are rounded to full packs.'), num('moq', 'Supplier minimum order', '', 'units', 'int', opt=True), num('current', 'Your current order quantity', '', 'units', 'pos', opt=True, help='Shows what changing would save.'),
], 'Assumes steady demand and one price at every quantity. The total changes little near the EOQ, so rounding to a full pack or pallet is fine.',
    'EOQ = √(2 × yearly demand × order cost ÷ holding cost per unit). Yearly cost = demand ÷ quantity × order cost + quantity ÷ 2 × holding cost.',
    [('I do not know my holding cost.', 'Choose "% of unit cost". Many companies use 15–25% of the item value per year.'),
     ('What counts as order cost?', 'The work of raising, following up, receiving and paying one order, plus any fixed freight. Not the price of the goods.')],
    'Calculate economic order quantity (EOQ), rounded to packs and supplier minimum, with yearly ordering and holding cost.')

Z = [('0.84', '80%'), ('1.28', '90%'), ('1.65', '95%'), ('1.96', '97.5%'), ('2.05', '98%'), ('2.33', '99%'), ('2.58', '99.5%'), ('3.09', '99.9%')]
calc('safety-stock', 'Safety stock and reorder point, with lead-time variation.', [
    sel('method', 'What varies', [('demand', 'Demand only'), ('both', 'Demand and lead time'), ('maxavg', 'Use maximum and average (no statistics)')], 'demand'), sel('per', 'Demand figures are', PER, 'day'),
    num('avgdemand', 'Average demand', 40, 'units', 'pos'), num('lt', 'Average lead time', 12, 'days', 'pos'),
    num('sd', 'Standard deviation of demand', 10, 'units', '', show='method=demand,both', help='For the same period as the demand.'), num('sdlt', 'Standard deviation of lead time', 2, 'days', '', show='method=both'),
    num('maxdemand', 'Maximum demand', 60, 'units', 'pos', show='method=maxavg'), num('maxlt', 'Maximum lead time', 16, 'days', 'pos', show='method=maxavg'),
    sel('z', 'Service level', Z, '1.65', show='method=demand,both', help='Chance of not running out during one lead time.'),
    num('unitcost', 'Unit cost', '', '$', '', opt=True), num('onhand', 'Stock on hand', '', 'units', '', opt=True, help='Shows if you should order now.'), num('onorder', 'Already on order', '', 'units', '', opt=True),
], 'The statistical methods assume demand follows a normal pattern. For slow or irregular items use the maximum and average method, or judgement.',
    'Demand only: z × σ demand × √lead time. Demand and lead time: z × √(lead time × σ demand² + demand² × σ lead time²). Maximum method: max demand × max lead time − average demand × average lead time. Reorder point = demand × lead time + safety stock.',
    [('Which service level should I choose?', '95% is a common start. Use 98–99% for critical items and 90% for cheap or slow ones. Every extra point costs more stock.'),
     ('How do I get the standard deviation?', 'Put the daily or weekly demand in Excel and use STDEV.S. Use at least 12 values if you can.'),
     ('Is the service level the same as fill rate?', 'No. It is the chance of not running out in one lead time. The share of units delivered from stock is normally higher.')],
    'Calculate safety stock and reorder point for demand and lead-time variation, by service level or the maximum and average method.')

calc('inventory-turnover', 'Turnover, days of inventory and cash released.', [
    sel('period', 'COGS is for', [('365', 'One year'), ('182.5', 'Six months'), ('91.25', 'One quarter'), ('30.4167', 'One month')], '365'), num('cogs', 'Cost of goods sold', 960000, '$'),
    sel('avgmode', 'Inventory figure', [('avg', 'I know the average'), ('openclose', 'Use opening and closing stock')], 'avg'), num('invinv', 'Average inventory', 120000, '$', 'pos', show='avgmode=avg'),
    num('opening', 'Opening inventory', 130000, '$', '', show='avgmode=openclose'), num('closing', 'Closing inventory', 110000, '$', '', show='avgmode=openclose'), num('target', 'Target turnover per year', '', 'times', 'pos', opt=True),
], 'Use cost, not sales value, on both sides. For seasonal stock, average the twelve month-end values.',
    'Turnover = cost of goods sold ÷ average inventory. Days of inventory = days in the period ÷ turnover.',
    [('What is a good turnover?', 'It depends on the industry: fresh food can turn weekly and spare parts once a year. Compare with your own history first.')],
    'Calculate inventory turnover and days of inventory for a year, quarter or month, and the cash released at a target turnover.')

calc('otif-fill-rate', 'OTIF, line fill, unit fill and gap to target.', [
    num('orders', 'Orders', 500, '', 'pos int'), num('otif', 'Orders on time and in full', 452, '', 'int'), num('lines', 'Order lines', 2100, '', 'pos int'), num('filllines', 'Lines delivered complete', 1985, '', 'int'),
    num('ontime', 'Orders on time', '', '', 'int', opt=True), num('infull', 'Orders in full', '', '', 'int', opt=True), num('unitsord', 'Units ordered', '', '', 'pos', opt=True), num('unitsship', 'Units delivered', '', '', '', opt=True), num('target', 'OTIF target', '', '%', 'max:100', opt=True),
], 'Agree first which date counts (requested or confirmed), how much early or late is allowed, and how part deliveries are treated.',
    'OTIF = orders on time and in full ÷ orders. Line fill = complete lines ÷ lines. Unit fill = units delivered ÷ units ordered.',
    [('Why measure both?', 'OTIF is what the customer feels: one late or short line fails the whole order. Fill rate shows how well stock covers demand.'),
     ('Why is OTIF lower than on time and in full?', 'An order must pass both tests, so OTIF can never be higher than the lower of the two.')],
    'Calculate OTIF, on-time, in-full, line fill and unit fill rate, with the gap to your target.')

calc('days-of-supply', 'How long stock lasts, run-out date and latest order date.', [
    num('inventory', 'Stock on hand', 2400, 'units'), num('usage', 'Usage', 60, 'units', 'pos'), sel('per', 'Usage is', PER, 'day'),
    num('safety', 'Safety stock', '', 'units', '', opt=True), num('incoming', 'Incoming stock', '', 'units', '', opt=True), num('lt', 'Supplier lead time', '', 'days', '', opt=True, help='Shows the latest date to order.'),
], 'Use expected usage, not only the past, when demand is changing or seasonal. Dates count calendar days from today.',
    'Days of supply = stock on hand ÷ daily usage. Latest order date = the day stock reaches safety stock − lead time.',
    [('History or forecast?', 'Use the forecast if you have one. History is fine for stable items.'), ('What should I leave out of stock?', 'Leave out stock you cannot use: blocked, damaged or already promised to other orders.')],
    'See how many days your stock will last, the run-out date and the latest date to reorder.')

calc('min-max', 'Min and max levels, and how much to order now.', [
    num('avgdemand', 'Average demand', 35, 'units'), sel('per', 'Demand is', PER, 'day'), num('lt', 'Lead time', 10, 'days'), num('safety', 'Safety stock', 120, 'units'), num('review', 'Days between orders', 14, 'days', 'int', help='How often you review and order.'),
    num('onhand', 'Stock on hand', '', 'units', '', opt=True, help='Shows how much to order now.'), num('onorder', 'Already on order', '', 'units', '', opt=True), num('pack', 'Pack size', '', 'units', 'pos int', opt=True),
], 'Works well for steady items. Review the levels when demand, lead time or pack size changes.',
    'Min = demand per day × lead time + safety stock. Max = min + demand per day × days between orders. Order = max − (stock + on order) when stock is at or below min.',
    [('When do I order?', 'When stock on hand plus stock on order is at or below min. Order enough to reach max.')],
    'Set min and max stock levels from demand, lead time and safety stock, and see how much to order now.')

calc('carrying-cost', 'Cost of holding stock per year, month and day.', [
    num('avginv', 'Average inventory value', 150000, '$'), sel('ratemode', 'Holding rate', [('total', 'One total rate'), ('parts', 'Add it up from parts')], 'total'), num('rate', 'Yearly rate', 20, '%', '', show='ratemode=total'),
    num('capital', 'Cost of money', 10, '%', '', show='ratemode=parts'), num('storage', 'Storage and handling', 5, '%', '', show='ratemode=parts'), num('insur', 'Insurance and tax', 2, '%', '', show='ratemode=parts'), num('risk', 'Damage, loss, obsolescence', 3, '%', '', show='ratemode=parts'),
    num('days', 'Days held', '', 'days', '', opt=True, help='Cost of holding this stock for a number of days.'), num('cut', 'If stock is reduced by', '', '%', 'max:100', opt=True),
], 'The rate should cover the cost of money, storage, insurance, tax, damage and obsolescence.',
    'Cost per year = average inventory value × yearly rate. Per month = ÷ 12. Per day = ÷ 365.',
    [('Which rate should I use?', '15–25% a year is common. If you do not have one, choose "Add it up from parts" and start with your borrowing rate.')],
    'Calculate the yearly, monthly and daily cost of holding inventory, from one rate or its parts.')

calc('demand-forecast', 'Five forecast methods tested on your own history.', [
    area('history', 'Demand history', '120,135,128,142,150,138', help='Oldest first, separated by commas, spaces or new lines. You can paste a column from Excel.', rows=3),
    num('periods', 'Moving-average periods', 3, '', 'pos int'), num('alpha', 'Smoothing alpha', 0.3, '0 to 1', 'max:1'), num('ahead', 'Periods to forecast', 3, '1 to 12', 'pos int max:12'),
    num('season', 'Season length', '', 'periods', 'pos int', opt=True, help='For example 12 for monthly data with a yearly pattern.'), text('weights', 'Weights, oldest to newest', '', '1, 2, 3', opt=True, help='Leave empty for 1, 2, 3…'),
], 'The tick shows the method with the smallest past error, which is not a promise about the future. Take out one-off orders before you forecast.',
    'Moving average = average of the last N values. Exponential smoothing = α × actual + (1 − α) × last forecast. Trend = straight line through the history. Average miss = average of the absolute errors when forecasting one period ahead.',
    [('What does alpha do?', 'A low alpha (0.1–0.3) gives a smooth forecast. A high alpha (0.5 or more) follows recent changes quickly.'),
     ('How much history do I need?', 'At least 6 values to compare methods. For a yearly season, use two full years or more.')],
    'Forecast demand with moving average, weighted average, exponential smoothing, trend and seasonal methods, and see which fits your history best.')

calc('abc-analysis', 'Class A, B and C items from a CSV or Excel file.', [
    '<div class="field wide"><label for="file">CSV or Excel file</label><input type="file" id="file" accept=".csv,.txt,.tsv,.xlsx,.xls,text/csv"><small class="hint">Needs an item column and either a yearly value column, or quantity and unit cost columns.</small></div>',
    num('acut', 'Class A up to', 80, '% of value', 'pos under:100'), num('bcut', 'Class B up to', 95, '% of value', 'pos max:100'),
    text('skucol', 'Item column', '', 'found automatically', opt=True), text('valcol', 'Yearly value column', '', 'found automatically', opt=True),
], 'Works best with 20 or more items. Your file is read in this browser and is not uploaded. Rows with the same item are added together.',
    'Items are sorted by yearly value, highest first. A = items up to 80% of total value, B = the next 15%, C = the rest. You can change both limits.',
    [('What do I do with the classes?', 'Count and review A items often and keep their stock tight. Order C items rarely, in larger quantities, and check them for obsolete stock.'),
     ('Which column names are found?', 'For the item: sku, item, item code, part number, product or material. For the value: annual_value, value, amount, sales, usage value or consumption value. Otherwise quantity × unit cost.')],
    'Upload a CSV or Excel list and get ABC classes by yearly value, with your own limits and a downloadable result.')

# ==================== Procurement ====================
def supplier(i, q, d, p, s):
    x = '' if i == 1 else str(i)
    show = '' if i == 1 else ('count=2,3' if i == 2 else 'count=3')
    return [head(f'Supplier {i}', show or 'count=2,3'), text(f'name{i}', 'Name', '', f'Supplier {i}', show=show or 'count=2,3', opt=True, wide=True)] + [
        num(k + x, l, v, '0–100', 'max:100', show=show) for k, l, v in (('q', 'Quality', q), ('d', 'Delivery', d), ('p', 'Price', p), ('s', 'Service', s))]


calc('supplier-scorecard', 'Weighted score for one supplier, or compare up to three.', [
    sel('count', 'Suppliers', [('1', 'Score one supplier'), ('2', 'Compare two'), ('3', 'Compare three')], '1', wide=True),
    head('Weights (must add up to 100%)'), num('wq', 'Quality', 35, '%', 'max:100'), num('wd', 'Delivery', 30, '%', 'max:100'), num('wp', 'Price', 20, '%', 'max:100'), num('ws', 'Service', 15, '%', 'max:100'),
    *supplier(1, 90, 85, 75, 88), *supplier(2, 80, 92, 85, 80), *supplier(3, 85, 78, 92, 75),
], 'Use the same period and the same measures for every supplier. Turn facts into scores, for example 96% on-time delivery = 96.',
    'Score = quality × weight + delivery × weight + price × weight + service × weight. Grade A from 90, B from 80, C from 70, D below 70.',
    [('How often should I score?', 'Every quarter is common for main suppliers, and every six or twelve months for the rest.'), ('How do I score price?', 'Give the lowest price 100 and the others lowest price ÷ their price × 100.')],
    'Score suppliers on quality, delivery, price and service with your own weights, and compare up to three side by side.')


def quote(i, p, f):
    show = '' if i < 3 else ('count=3,4' if i == 3 else 'count=4')
    return [head(f'Quote {i}', show), text(f'name{i}', 'Supplier', '', f'Quote {i}', show=show, opt=True), num(f'p{i}', 'Unit price', p, '$', '', show=show), num(f'f{i}', 'Freight, total', f, '$', '', show=show),
            num(f'du{i}', 'Duty', '', '%', 'max:1000', show=show, opt=True), num(f'ot{i}', 'Other costs, total', '', '$', '', show=show, opt=True), num(f'moq{i}', 'Minimum order', '', 'units', 'int', show=show, opt=True), num(f'lt{i}', 'Lead time', '', 'days', '', show=show, opt=True)]


calc('rfq-comparison', 'Compare two to four quotes on full cost per unit.', [
    num('qty', 'Quantity you need', 5000, 'units', 'pos int'), sel('count', 'Quotes', [('2', 'Two'), ('3', 'Three'), ('4', 'Four')], '2'),
    *quote(1, '4.20', 1200), *quote(2, '4.45', 600), *quote(3, '4.35', 800), *quote(4, '4.10', 1500),
    head('Shared settings'), sel('dutyon', 'Duty is charged on', [('price', 'Price only'), ('cf', 'Price + freight')], 'price'), num('dayvalue', 'Cost of one extra day of lead time', '', '$', '', opt=True, help='Used only when every quote has a lead time.'),
], 'Compare quotes with the same currency, delivery term (Incoterm), quality and validity. Payment terms and risk are not in the number.',
    'Cost per unit = (price × quantity + freight + duty + other costs) ÷ quantity. If the minimum order is higher than your need, the minimum order is used.',
    [('Why not compare price only?', 'Freight, duty, tooling and minimum orders can turn the lowest price into the highest cost.'), ('What goes in "other costs"?', 'One-time costs for this order: tooling, samples, inspection, bank charges or packing.')],
    'Compare two to four supplier quotes on full cost per unit: price, freight, duty, other costs, minimum order and lead time.')


def option(i, p, a, m, r):
    x = '' if i == 1 else '2'
    show = 'count=2' if i == 2 else ''
    return [head(f'Option {"AB"[i - 1]}', 'count=2'), text(f'name{i}', 'Name', '', f'Option {"AB"[i - 1]}', show='count=2', opt=True, wide=True), num('purchase' + x, 'Purchase price', p, '$', '', show=show), num('setup' + x, 'Set-up, delivery, training', '', '$', '', show=show, opt=True),
            num('annual' + x, 'Running cost per year', a, '$', '', show=show), num('maintenance' + x, 'Maintenance per year', m, '$', '', show=show), num('downtime' + x, 'Downtime cost per year', '', '$', '', show=show, opt=True), num('resale' + x, 'Resale value at the end', r, '$', '', show=show)]


calc('tco', 'Total cost over the full life, for one or two options.', [
    sel('count', 'Compare', [('1', 'One option'), ('2', 'Two options')], '1'), num('years', 'Years of use', 5, 'years', 'pos int max:100'),
    *option(1, 25000, 4200, 1500, 3000), *option(2, 32000, 3000, 900, 6000),
    head('Money over time'), num('infl', 'Running costs rise per year', '', '%', 'max:100', opt=True), num('disc', 'Discount rate', '', '%', 'max:100', opt=True, help='Turns future money into today’s value.'),
], 'Use the same years and the same work output for both options. Taxes and depreciation are not included.',
    'Total cost = purchase + set-up + yearly costs × years − resale value. With a discount rate, each year’s cost is divided by (1 + rate) to the power of the year.',
    [('Do I need a discount rate?', 'Not for a quick look. Use it for long periods or large sums; companies often take their cost of capital.'), ('What do people forget?', 'Energy, operators, spare parts, downtime and the cost of removal at the end.')],
    'Calculate total cost of ownership over the full life for one or two options, with maintenance, downtime, resale, inflation and discount rate.')

calc('make-vs-buy', 'Make or buy at your quantity, with break-even.', [
    num('qty', 'Quantity', 25000, 'units', 'pos int'), num('fixed', 'Fixed cost to make', 15000, '$', help='Machines, tooling, set-up.'), num('varmake', 'Cost to make one unit', '3.10', '$'), num('buyprice', 'Price to buy one unit', 3.85, '$'),
    num('buyfixed', 'One-time cost when buying', '', '$', '', opt=True, help='Tooling at the supplier, approval.'), num('buyextra', 'Freight and duty per unit bought', '', '$', '', opt=True),
], 'Quality, lead time, free capacity and know-how also matter. Leave out costs that stay the same in both cases.',
    'Make = fixed cost + unit cost × quantity. Buy = one-time cost + (price + freight and duty) × quantity. Break-even = difference in fixed cost ÷ difference in unit cost.',
    [('What does "None" mean for break-even?', 'One option has both the lower fixed cost and the lower unit cost, so it is lower at every quantity.')],
    'Compare making and buying at your quantity, with break-even quantity and cost per unit.',
    example={'fixed': 15000, 'varmake': 3.10, 'buyprice': 3.85, 'qty': 25000})

calc('moq-planner', 'What a minimum order means for cash, stock and shelf life.', [
    num('demand', 'Yearly demand', 6000, 'units', 'pos'), num('moq', 'Minimum order (MOQ)', 1500, 'units', 'pos'), num('cost', 'Unit cost', '8.50', '$'), num('holdingrate', 'Yearly holding rate', 20, '%'),
    num('ordercost', 'Cost of placing one order', '', '$', '', opt=True), num('shelf', 'Shelf life', '', 'months', 'pos', opt=True),
    sel('compare', 'Compare a second offer?', YESNO, 'no'), num('moq2', 'Second MOQ', 3000, 'units', 'pos', show='compare=yes'), num('cost2', 'Second unit cost', 7.9, '$', '', show='compare=yes'),
], 'Assumes every order is exactly the MOQ and that stock is used evenly. Safety stock is not included.',
    'Months covered = MOQ ÷ yearly demand × 12. Average stock = MOQ ÷ 2. Holding cost = average stock × unit cost × holding rate.',
    [('The MOQ is too high. What can I do?', 'Ask for one order with split deliveries, a small extra price for a lower MOQ, shared raw material across items, or a trial order.')],
    'See what a supplier MOQ means for months of cover, cash, holding cost and shelf life, and compare two offers.')

calc('early-payment-discount', 'Is paying early worth it?', [
    num('discount', 'Discount', 2, '%', 'pos under:100'), num('discdays', 'Pay within', 10, 'days', 'int'), num('netdays', 'Normal due date', 30, 'days', 'pos int'), sel('basis', 'Days in a year', [('365', '365'), ('360', '360')], '365'),
    num('amount', 'Invoice amount', '', '$', 'pos', opt=True), num('funds', 'Your cost of money', '', '% per year', '', opt=True, help='Loan rate, or what the cash could earn.'),
], 'Compare the yearly return with your borrowing rate or with what the cash could earn elsewhere.',
    'Yearly return = discount ÷ (100 − discount) × days in a year ÷ (due days − discount days).',
    [('What does 2/10 net 30 mean?', 'Pay within 10 days and take 2% off, or pay the full amount in 30 days. Paying early is worth about 37% a year.')],
    'Turn a payment discount such as 2/10 net 30 into a yearly return, and compare it with your cost of money.')

calc('cash-conversion-cycle', 'Days of cash tied up, from days or from balances.', [
    sel('mode', 'Enter', [('days', 'Days (DIO, DSO, DPO)'), ('amounts', 'Amounts from the accounts')], 'days', wide=True),
    num('dio', 'Days of inventory (DIO)', 55, 'days', '', show='mode=days'), num('dso', 'Days to collect from customers (DSO)', 42, 'days', '', show='mode=days'), num('dpo', 'Days to pay suppliers (DPO)', 35, 'days', '', show='mode=days'),
    num('inv', 'Average inventory', 120000, '$', '', show='mode=amounts'), num('rec', 'Average receivables', 160000, '$', '', show='mode=amounts'), num('pay', 'Average payables', 90000, '$', '', show='mode=amounts'), num('cogs', 'Cost of goods sold', 960000, '$', 'pos', show='mode=amounts'), num('revenue', 'Sales', 1400000, '$', 'pos', show='mode=amounts'),
    sel('period', 'Accounts are for', [('365', 'One year'), ('91.25', 'One quarter'), ('30.4167', 'One month')], '365', show='mode=amounts'),
], 'A lower number means less cash tied up. Use average balances, not one month-end.',
    'Cycle = days of inventory + days to collect − days to pay. DIO = inventory ÷ COGS × days. DSO = receivables ÷ sales × days. DPO = payables ÷ COGS × days.',
    [('Can it be negative?', 'Yes. It means customers pay you before you pay suppliers, as in many supermarkets and online shops.')],
    'Calculate the cash conversion cycle from DIO, DSO and DPO, or directly from inventory, receivables, payables and sales.')

# ==================== Warehouse ====================
calc('warehouse-cost-per-pallet', 'Cost per pallet handled and stored, and own vs 3PL.', [
    num('monthlycost', 'Warehouse cost per month', 25000, '$', help='Rent, staff, energy, equipment.'), num('positions', 'Pallet positions', 1200, '', 'pos int'), num('pallets', 'Pallets handled per month', 900, '', 'pos int'), num('handling', 'Extra handling cost per pallet', '3.50', '$'),
    num('stored', 'Average pallets in stock', '', '', 'pos', opt=True, help='Shows occupancy and cost per stored pallet.'), num('tplstore', '3PL storage price', '', '$/pallet/month', '', opt=True, help='Needs average pallets in stock.'), num('tplhandling', '3PL handling price', '', '$/pallet', '', opt=True),
], 'Do not count the same cost twice: put handling staff either in the monthly cost or in the handling cost per pallet.',
    'Cost per pallet handled = monthly cost ÷ pallets handled + handling per pallet. Cost per position = monthly cost ÷ positions. 3PL cost = storage price × pallets stored + handling price × pallets handled.',
    [('Handled or stored: which number should I use?', 'Use cost per pallet handled for fast-moving goods and cost per stored pallet for slow ones.')],
    'Calculate warehouse cost per pallet position, per pallet handled and per pallet stored, and compare your own warehouse with a 3PL.')

calc('rack-capacity', 'Pallet positions, bays needed and beam load check.', [
    num('bays', 'Bays', 40, '', 'pos int'), num('levels', 'Beam levels', 4, '', 'pos int'), num('perlevel', 'Pallets per level', 3, '', 'pos int'), sel('floor', 'Pallets on the floor too?', [('no', 'No, or already counted'), ('yes', 'Yes, add the floor level')], 'no'),
    num('utilization', 'Highest practical occupancy', 85, '%', 'pos max:100'), num('need', 'Pallets to store', '', '', 'pos int', opt=True, help='Shows spare space or bays needed.'),
    num('palletkg', 'Weight of one loaded pallet', '', 'kg', 'pos', opt=True), num('beamkg', 'Rated load per beam level', '', 'kg', 'pos', opt=True),
], 'The load check only compares two numbers. Rack safety needs the supplier’s load sign, correct installation and regular inspection.',
    'Total positions = bays × levels × pallets per level. Usable = total × practical occupancy. Load per level = pallets per level × pallet weight.',
    [('Why not plan at 100%?', 'You need free positions to receive and move goods. Above about 85–90% full, put-away slows down.')],
    'Calculate pallet rack capacity, usable positions, bays needed for your pallets and the load on each beam level.')

# ==================== Data & documents ====================
calc('business-day-lead-time', 'Add, subtract or count business days, with holidays.', [
    sel('mode', 'What do you want to do?', [('add', 'Add business days to a date'), ('sub', 'Go back from a date'), ('count', 'Count between two dates')], 'add', wide=True),
    text('start', 'Start date', '2026-10-11', kind='date'), num('days', 'Business days', 10, '', 'int', show='mode=add,sub'), text('end', 'End date', '2026-10-30', kind='date', show='mode=count'),
    sel('weekend', 'Days off each week', [('satsun', 'Saturday and Sunday'), ('frisat', 'Friday and Saturday'), ('sun', 'Sunday only'), ('none', 'None, 7 days a week')], 'satsun'), sel('include', 'Count the start day?', YESNO, 'no'),
    area('holidays', 'Holidays', '', '2026-10-20, 2026-12-25', opt=True, rows=2, help='Dates as YYYY-MM-DD, separated by commas or new lines.'),
], 'Holidays are not filled in for you, because they differ by country and state. Add the ones that matter for this shipment.',
    'The calculator moves one day at a time and skips your weekly days off and the holidays you enter.',
    [('Is the start day counted?', 'Not by default: 1 business day from Monday is Tuesday. Choose "Yes" to count the start day as day 1.'), ('How do I plan backwards?', 'Choose "Go back from a date" and enter the required delivery date to get the latest start date.')],
    'Add or subtract business days, or count them between two dates, with your weekend and holidays.')

calc('gtin-check-digit', 'Work out or check GTIN, UPC, EAN and SSCC codes.', [
    sel('mode', 'What do you want to do?', [('make', 'Work out the check digit'), ('verify', 'Check a full code')], 'make', wide=True),
    text('digits', 'Code', '061414112345', wide=True, help='Without the check digit: 7, 11, 12, 13 or 17 digits. Full code: 8, 12, 13, 14 or 18 digits.'),
], 'A correct check digit shows that the number is well formed. It does not prove that GS1 issued it or that it belongs to the right product.',
    'From right to left (without the check digit) multiply the digits by 3, 1, 3, 1… and add them. Check digit = the number that brings the sum to the next multiple of 10.',
    [('What is the check digit for?', 'It catches typing and scanning errors, such as one wrong digit.'), ('What is an SSCC?', 'The 18-digit number on a pallet label that identifies one logistic unit.')],
    'Calculate or verify the check digit of GTIN-8, UPC-A, EAN-13, GTIN-14 and SSCC-18 codes.')

calc('container-validator', 'Check one or many container numbers (ISO 6346).', [
    area('number', 'Container number', 'MSCU6639870', help='Paste one per line to check many. Leave out the last digit to work it out.', rows=3),
], 'This checks the format and the ISO 6346 check digit only. It does not show whether the container exists, where it is or who holds it.',
    'Letters become numbers (A=10, B=12 … Z=38, skipping 11, 22 and 33). Each position is multiplied by 1, 2, 4 … 512. Check digit = sum ÷ 11, remainder (10 is written as 0).',
    [('What do the letters mean?', 'The first three are the owner code. The fourth is the type: U for freight containers, J for detachable equipment and Z for trailers and chassis.'), ('The check digit is wrong. What now?', 'Most of the time one digit was typed wrongly. Compare with the number on the container door, the bill of lading and the carrier’s website.')],
    'Validate one or many shipping container numbers with the ISO 6346 check digit, or work out a missing check digit.')

calc('csv-duplicate-finder', 'Find and remove duplicate rows in a CSV or Excel file.', [
    '<div class="field wide"><label for="file">CSV or Excel file</label><input type="file" id="file" accept=".csv,.txt,.tsv,.xlsx,.xls,text/csv"><small class="hint">The first row must hold the column names. Read in this browser, not uploaded.</small></div>',
    text('column', 'Columns to compare', '', 'Empty = the whole row', opt=True, wide=True, help='One column name, or several separated by commas, for example: po_number, sku'),
    sel('ignorecase', 'Capital letters', [('no', 'ABC and abc are different'), ('yes', 'ABC and abc are the same')], 'no'), sel('ignorespace', 'Spaces and dashes inside', [('no', 'Keep as they are'), ('yes', 'Ignore (A-100 = A100)')], 'no'),
    sel('keep', 'In the cleaned file keep', [('first', 'The first row of each group'), ('last', 'The last row of each group')], 'first'),
], 'Check the list before you use the cleaned file. Two rows with the same number are sometimes both correct, for example split deliveries.',
    'Rows are duplicates when all compared columns match, after removing spaces at the start and end.',
    [('Does it change my file?', 'No. Your file stays as it is. You can download the list of duplicates and a cleaned copy.')],
    'Find duplicate rows in a CSV or Excel file by one or more columns, then download the list and a cleaned copy.')


# ---------- page writer ----------
FILE_TOOLS = {'abc-analysis', 'csv-duplicate-finder'}  # they read whole files already


def bulk_options():
    """The calculator list of the bulk page, grouped as on the tools page."""
    page = (ROOT / 'tools' / 'index.html').read_text(encoding='utf-8')
    out = ''
    for group, cards in re.findall(r'<h2[^>]*>([^<]*)</h2><div class="grid g3">(.*?)</div>', page, re.S):
        items = [(s, t) for s, t in re.findall(r'href="\.\./tools/([\w-]+)/"[^>]*>.*?<h3>(.*?)</h3>', cards, re.S) if s in CALCS and s not in FILE_TOOLS]
        if items:
            out += f'<optgroup label="{Q(html.unescape(group))}">' + ''.join(f'<option value="{s}">{E(html.unescape(t))}</option>' for s, t in items) + '</optgroup>'
    return out


def form_html(slug, c, old_form):
    example = c['example'] or json.loads(html.unescape(re.search(r"data-example='([^']*)'", old_form)[1]))
    # Only keep the example values that exist as fields; the rest comes from the defaults.
    fields = ''.join(c['fields'])
    ids = set(re.findall(r' id="([^"]+)"', fields))
    example = {k: v for k, v in example.items() if k in ids}
    return (f'<form class="calc" data-slug="{slug}" data-example=\'{json.dumps(example, ensure_ascii=False)}\' novalidate><div class="fgrid">{fields}</div>'
            '<div class="form-actions"><button class="btn" type="submit">Calculate</button>'
            + ('<button class="btn secondary example-btn" type="button">Try example</button>' if slug in FILE_TOOLS else '')
            + '<button class="btn secondary" type="button" data-more-options hidden>More options</button><button class="btn secondary" type="button" data-reset>Reset</button><button class="btn secondary" type="button" onclick="saveCalc()">Save inputs</button></div>'
            + (f'<p class="bulk-link">Many rows? <a href="../bulk-calculator/?calc={slug}">Calculate them from Excel</a></p>' if slug not in FILE_TOOLS else '') + '</form>')


# Further reading under the definitions: (address from tools/<slug>/, text)
G, T = '../../guides/', '../../trends/'
LEARN = {
    'volumetric-weight': [(T + '#parcel', '2027 courier price changes')], 'parcel-dim-weight': [(T + '#parcel', '2027 courier price changes')],
    'freight-class': [(T + '#nmfc', 'The new US freight class rules')], 'demurrage-detention': [(G + 'customs-delay/', 'Shipment stuck at customs: what to do')],
    'landed-cost': [(G + 'incoterms-2020/', 'Incoterms 2020 explained'), (T + '#customs', 'Customs changes to know')],
    'customs-duty-estimator': [(T + '#customs', 'Customs changes to know'), (G + 'shipping-documents/', 'Shipping documents checklist')],
    'air-vs-sea': [(T + '#ocean', 'Sea freight: prices and routes')], 'lcl-vs-fcl': [(T + '#ocean', 'Sea freight: prices and routes')],
    'cargo-insurance': [(G + 'incoterms-2020/', 'Incoterms 2020: who insures')], 'safety-stock': [(G + 'stockout-response/', 'Stock-out response plan')],
    'days-of-supply': [(G + 'stockout-response/', 'Stock-out response plan')], 'freight-cost-per-kg': [(G + 'freight-dispute/', 'How to dispute a freight invoice')],
    'rfq-comparison': [(G + 'incoterms-2020/', 'Incoterms 2020 explained')], 'shipment-co2': [(T + '#carbon', 'Carbon rules for importers')],
    'container-validator': [(G + 'bill-of-lading/', 'How to read a bill of lading')], 'container-load': [(T + '#ocean', 'Sea freight: prices and routes')],
}


def terms_html(keys, base):
    return '<dl class="terms">' + ''.join(f'<div><dt><a href="{base}#{k}">{E(TERMS[k][0])}</a></dt><dd>{E(TERMS[k][2])}</dd></div>' for k in keys) + '</dl>'


def tool_html(slug, c, old_form):
    """Everything between the page heading and "Related calculators"."""
    g, li = GUIDE[slug], lambda items: '<ul>' + ''.join(f'<li>{E(x)}</li>' for x in items) + '</ul>'
    cards = ''.join(f'<button type="button" class="ex-card example-btn" aria-pressed="false" data-ex=\'{html.escape(json.dumps(v, ensure_ascii=False), quote=False).replace(chr(39), "&#39;")}\'><strong>{E(t)}</strong><span>{E(d)}</span></button>' for t, d, v in g['ex'])
    learn = ''.join(f'<li><a href="{u}">{E(t)}</a></li>' for u, t in LEARN.get(slug, [])) + '<li><a href="../../glossary/">All terms in the glossary</a></li>'
    live = slug not in FILE_TOOLS
    return ('<!--tool-->' + (f'<div class="ex-row"><h2>Start with an example</h2><div class="ex-cards">{cards}</div></div>' if cards else '')
            + f'<div class="tool{"" if live else " tool-file"}"><div class="tool-in"><h2 class="tool-h"><span>1</span>Your numbers</h2>{form_html(slug, c, old_form)}</div>'
            + '<aside class="tool-out" aria-label="Result"><div class="tool-stick"><h2 class="tool-h"><span>2</span>Result' + (' <small>updates as you type</small>' if live else '') + '</h2><div class="result" id="result" style="display:none"></div></div></aside>'
            + '<div class="tool-more">' + ('<div class="card" id="kept" hidden></div><div class="card" id="whatif" hidden></div><div class="card" id="result-table" hidden></div>' if live else '')
            + f'<div class="steps" id="steps" style="display:none"></div><div id="savedlist"></div></div></div>'
            + f'<div class="tool-guide"><h2>Understand it</h2><div class="grid g3"><div class="card"><h3>When to use it</h3><p>{E(g["use"])}</p></div><div class="card"><h3>How to read the result</h3>{li(g["read"])}</div><div class="card"><h3>Common mistakes</h3>{li(g["avoid"])}</div></div>'
            + f'<div class="note"><strong>Note:</strong> {E(c["note"])}</div>'
            + f'<h2>Words used here</h2>{terms_html(g["terms"], "../../glossary/")}'
            + f'<div class="grid g2 tool-last"><div class="card"><h3>Formula</h3><p>{E(c["formula"])}</p></div><div class="card"><h3>Learn more</h3><ul>{learn}</ul></div></div>'
            + '<h2>Questions</h2><div class="faq">' + ''.join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in c['faqs']) + '</div></div>'
            + '<p style="margin-top:20px"><a href="../../tools/">&larr; All tools</a> | <a href="../../suggest/">Suggest a change</a></p><!--/tool-->')


def build(slug, c, s):
    s = re.sub(r'(?:<!--tool-->|<div style="margin-top:24px"><form class="calc").*?(?:<!--/tool-->|</p></div>)(?=</div></section><section class="related">)', lambda m: tool_html(slug, c, m[0]), s, count=1, flags=re.S)
    faq = {'@context': 'https://schema.org', '@type': 'FAQPage', 'mainEntity': [{'@type': 'Question', 'name': q, 'acceptedAnswer': {'@type': 'Answer', 'text': a}} for q, a in c['faqs']]}
    s = re.sub(r'<script type="application/ld\+json">\{"@context": "https://schema.org", "@type": "FAQPage".*?</script>', lambda m: '<script type="application/ld+json">' + json.dumps(faq, ensure_ascii=False) + '</script>', s, count=1, flags=re.S)
    if c['desc']:
        old = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', s)[1])
        for a, b in ((Q(old), Q(c['desc'])), (E(old), E(c['desc'])), (json.dumps(old, ensure_ascii=False)[1:-1], c['desc']), (json.dumps(old)[1:-1], c['desc'])):
            s = s.replace(a, b)
        s = re.sub(r'<p class="lead">.*?</p>', f'<p class="lead">{E(c["desc"])}</p>', s, count=1, flags=re.S)
    s = re.sub(r'(?:<script src="\.\./\.\./assets/js/calc(?:-view)?\.js[^"]*"></script>)*(<script src="\.\./\.\./assets/js/app\.js)', lambda m: f'<script src="../../assets/js/calc.js?v={VERSION}"></script><script src="../../assets/js/calc-view.js?v={VERSION}"></script>' + m[1], s, count=1)
    return s


def glossary(s):
    groups = {}
    for k, (name, group, _) in TERMS.items():
        groups.setdefault(group, []).append(k)
    tool = {}
    for slug, g in GUIDE.items():
        for k in g['terms']:
            tool.setdefault(k, slug)
    out = ''
    for g, keys in groups.items():
        out += f'<section class="gl-group"><h2>{E(g)}</h2><dl class="terms">' + ''.join(
            f'<div id="{k}"><dt>{E(TERMS[k][0])}</dt><dd>{E(TERMS[k][2])}' + (f' <a href="../tools/{tool[k]}/">{E(NAMES[tool[k]])}</a>' if k in tool else '') + '</dd></div>'
            for k in sorted(keys, key=lambda k: TERMS[k][0].lower())) + '</dl></section>'
    data = {'@context': 'https://schema.org', '@type': 'DefinedTermSet', 'name': 'FreightKit glossary', 'url': 'https://freightkit.in/glossary/',
            'hasDefinedTerm': [{'@type': 'DefinedTerm', 'name': n, 'description': d, 'url': f'https://freightkit.in/glossary/#{k}'} for k, (n, _, d) in TERMS.items()]}
    s = re.sub(r'<!--terms-->.*?<!--/terms-->', lambda m: '<!--terms-->' + out + '<!--/terms-->', s, flags=re.S)
    s = re.sub(r'(<b id="gl-count">).*?(</b>)', lambda m: m[1] + str(len(TERMS)) + m[2], s)
    return re.sub(r'(<script type="application/ld\+json" id="gl-data">).*?(</script>)', lambda m: m[1] + json.dumps(data, ensure_ascii=False) + m[2], s, flags=re.S)


NAMES = {}
PO_TERMS = 'eta lead-time otif moq incoterms safety-stock'.split()
CHARGES = 'base-freight fuel-surcharge thc documentation-fee peak-season demurrage detention accessorial'.split()


def main():
    for slug in CALCS:
        NAMES[slug] = html.unescape(re.search(r'<h1>(.*?)</h1>', (ROOT / 'tools' / slug / 'index.html').read_text(encoding='utf-8'))[1])
    check = '--check' in sys.argv
    changed = []
    texts = {}
    for page in sorted(ROOT.glob('tools/**/index.html')):
        slug = page.parent.name
        if slug == 'freight-invoice-audit':  # copied from Document Review below
            continue
        old = page.read_text(encoding='utf-8')
        new = build(slug, CALCS[slug], old) if slug in CALCS else old
        new = re.sub(r'(<!--bulk-options-->).*?(<!--/bulk-options-->)', lambda m: m[1] + bulk_options() + m[2], new, flags=re.S)
        # Short descriptions on the tool cards (tools page and "Related calculators").
        for s, c in CALCS.items():
            new = re.sub(r'(<a class="[^"]*toolcard[^"]*"[^>]*href="(?:[^"]*/)?' + s + r'/"[^>]*>(?:(?!</a>).)*?<p>).*?(</p>)', lambda m: m[1] + E(c['card']) + m[2], new, flags=re.S)
        texts[page] = new
        if new != old:
            changed.append(page)
    # One stylesheet and script version on every public page.
    for page in sorted(p for p in ROOT.rglob('*.html') if not {'Data', 'bo-src', 'New folder', 'bo-planning', '.git', '.claude'} & set(p.relative_to(ROOT).parts)):
        old = page.read_text(encoding='utf-8')
        new = texts.get(page, old)
        if page.parent.name == 'glossary':
            new = glossary(new)
        new = re.sub(r'<!--charges-->.*?<!--/charges-->', lambda m: '<!--charges-->' + terms_html(CHARGES, '../glossary/') + '<!--/charges-->', new, flags=re.S)
        new = re.sub(r'<!--po-terms-->.*?<!--/po-terms-->', lambda m: '<!--po-terms-->' + terms_html(PO_TERMS, '../../glossary/') + '<!--/po-terms-->', new, flags=re.S)
        if page.parent.name == 'freight-invoice-audit':  # same check as Document Review, kept at its old address
            src = (ROOT / 'document-process/index.html').read_text(encoding='utf-8')
            part = src[src.index('<span class="badge">Document review'):src.index('</div></section></main>')]
            part = re.sub(r'<!--/?charges-->', '', part).replace('../', '@@').replace('@@tools/', '../').replace('@@', '../../')
            new = re.sub(r'(<nav class="breadcrumbs".*?</nav>).*?(</div></section></main>)', lambda m: m[1] + part + m[2], new, count=1, flags=re.S)
        new = re.sub(r'(assets/js/(?:app|bulk|calc|calc-view|builder|builder-core|workflows|document-process-v4)\.js)(?:\?v=\w+)?', rf'\1?v={VERSION}', new)
        new = re.sub(r'(href="[^"]*assets/css/style\.css)(?:\?v=\w+)?"', rf'\1?v={VERSION}"', new)
        if new != old:
            if page not in changed:
                changed.append(page)
            if not check:
                page.write_text(new, encoding='utf-8', newline='')
    print(f'{len(CALCS)} calculators; {len(changed)} pages ' + ('need updating' if check else 'updated'))
    return 1 if check and changed else 0


if __name__ == '__main__':
    raise SystemExit(main())
