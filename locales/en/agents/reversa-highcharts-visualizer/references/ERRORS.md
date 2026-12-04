# Error Handling — Highcharts Visualizer

## Insufficient or empty data

**Symptom:** The chart renders empty or with the message "No data to display".

**Action:** Configure the `noData` module or check the data before creating the chart:

```javascript
// Include after the core: assets/vendor/highcharts-no-data-to-display.js
lang: { noData: 'No data available to display' },
noData: { style: { fontWeight: 'bold', fontSize: '16px', color: '#666' } }
```

Warn the user:
> "The data provided seems to be empty or was not processed correctly. Could you check?"

## Incompatible data format

**Symptom:** Error in the console or chart with NaN/undefined values.

**Action:** Validate the data with `scripts/parse_data.py` before embedding. The script automatically converts
numeric strings ("1.234,56" → 1234.56) and dates in multiple formats.

## Missing or invalid local asset

**Symptom:** the file `assets/vendor/highcharts.js` or a required module is missing or has a differing hash; the chart may not be recognized.

**Action:** report the exact path and ask the Publisher to prepare the assets while there is a connection.
Validate the files against `vendor-pins.yaml` before generating; record `vendorMissing` and do not
report the page as rendered. Do not download during generation or resort to a CDN.
Also check the order: core, dependencies, chart module, accessibility, boost last.
For example:

```html
<script src="assets/vendor/highcharts.js"></script>
<script src="assets/vendor/highcharts-treemap.js"></script>
<script src="assets/vendor/highcharts-sunburst.js"></script>
<script src="assets/vendor/highcharts-accessibility.js"></script>
```

Image export through a remote service is forbidden. Keep `exporting.enabled: false`
until you verify CSV/table locally; if enabled, load exporting before export-data,
limit the menu to those options, and set `fallbackToExportServer: false`.

## Non-responsive chart

**Symptom:** The chart does not resize with the window, or is cut off.

**Action:** Do not set a fixed `chart.width`. Use a container with responsive CSS.
Make sure that `chart.reflow` is not disabled.

```javascript
chart: { 
    // DO NOT set a fixed width/height
    // Let Highcharts adapt to the container
    reflow: true
}
```

## Slow performance with a lot of data

**Symptom:** The chart freezes or takes long to render with >10,000 points.

**Action:**

1. Include `assets/vendor/highcharts-boost.js` last
2. Set `boostThreshold: 5000` on the series
3. Disable animations: `plotOptions: { series: { animation: false } }`
4. Disable markers: `marker: { enabled: false }`
5. Consider aggregating the data (downsampling) via `scripts/analyze_data.py`

## Tooltips with incorrect values

**Symptom:** The tooltip shows "undefined" or the wrong format.

**Action:** Check whether the data is in the correct format for the chart type.
Use a custom `tooltip.formatter` to have full control over the format.

## Unreadable colors

**Symptom:** Series or labels with insufficient contrast.

**Action:** Use `Highcharts.getOptions().colors` to check the active palette.
For dark mode, make sure that labels/grid/tick have light colors.
The accessibility module warns about contrast problems.

## CSV with a different encoding (UTF-8 BOM, Latin1)

**Symptom:** Special characters (accents) appear as "�" or "Ã©".

**Action:** `scripts/parse_data.py` tries to detect the encoding automatically.
If it fails, force the encoding:

```bash
python scripts/parse_data.py dados.csv --encoding latin1
```

## Excel file with multiple sheets

**Symptom:** The extracted data is from the wrong sheet.

**Action:**

```bash
python scripts/parse_data.py dados.xlsx --sheet "Sheet2"
```
