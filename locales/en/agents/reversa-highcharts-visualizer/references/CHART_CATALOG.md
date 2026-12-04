# Highcharts Chart Catalog

Complete reference of the 40+ chart types with usage guidance and option examples.

The examples are options, not complete pages. Use only the pinned local assets
listed in `SKILL.md`, after preparation and validation by the Publisher. Types that depend
on unpinned modules are unavailable offline until they are pinned; do not silently
swap the requested chart.

---

## 1. Line & Spline

**When to use:** Trends over time, time series, evolution of metrics.

**Variants:** `line`, `spline` (smooth curves), `step` (steps)

```javascript
{
    chart: { type: 'line' },
    title: { text: 'Chart Title' },
    xAxis: { categories: ['Jan','Feb','Mar','Apr','May','Jun'] },
    yAxis: { title: { text: 'Values' } },
    plotOptions: {
        line: {
            dataLabels: { enabled: true },
            enableMouseTracking: true
        }
    },
    series: [{
        name: 'Series A',
        data: [7, 6.9, 9.5, 14.5, 18.2, 21.5]
    }]
}
```

---

## 2. Area & Areaspline

**When to use:** Trends with volume/magnitude, composition over time (stacked).

**Variants:** `area`, `areaspline`, `arearange`, `areasplinerange`

`arearange` and `areasplinerange` require `assets/vendor/highcharts-more.js`.

```javascript
{
    chart: { type: 'areaspline' },
    plotOptions: {
        areaspline: {
            fillOpacity: 0.3,
            marker: { enabled: false }
        }
    },
    series: [{ name: 'Series', data: [...] }]
}
```

**Stacked area** for composition:

```javascript
plotOptions: {
    area: {
        stacking: 'normal', // or 'percent' for 100%
        lineWidth: 1,
        marker: { enabled: false }
    }
}
```

---

## 3. Column & Bar

**When to use:** Comparison between discrete categories. Column = vertical, Bar = horizontal.

**Variants:** `column`, `bar`, `columnrange`, `columnpyramid`

`columnrange` requires `assets/vendor/highcharts-more.js`; `columnpyramid` is unavailable offline until its module is pinned.

```javascript
{
    chart: { type: 'column' },
    xAxis: { categories: ['A', 'B', 'C', 'D'] },
    plotOptions: {
        column: {
            borderRadius: 5,
            dataLabels: { enabled: true }
        }
    },
    series: [
        { name: 'Series 1', data: [49, 71, 106, 129] },
        { name: 'Series 2', data: [83, 78, 98, 93] }
    ]
}
```

**Stacked / Grouped / Percent:**

```javascript
plotOptions: {
    column: {
        stacking: 'normal', // 'percent' for 100%
        groupPadding: 0.1,
        pointPadding: 0.05
    }
}
```

---

## 4. Pie & Donut

**When to use:** Composition of a whole, proportions, market share. Maximum 7-8 slices.

```javascript
{
    chart: { type: 'pie' },
    plotOptions: {
        pie: {
            allowPointSelect: true,
            cursor: 'pointer',
            dataLabels: {
                enabled: true,
                format: '<b>{point.name}</b>: {point.percentage:.1f}%'
            },
            showInLegend: true
        }
    },
    series: [{
        name: 'Share',
        colorByPoint: true,
        data: [
            { name: 'Item A', y: 45 },
            { name: 'Item B', y: 26.8 },
            { name: 'Item C', y: 12.8, sliced: true, selected: true },
            { name: 'Others', y: 15.4 }
        ]
    }]
}
```

**Donut** (pie with innerSize):

```javascript
plotOptions: { pie: { innerSize: '60%' } }
```

**Semi-circle donut:**

```javascript
plotOptions: {
    pie: {
        innerSize: '50%',
        startAngle: -90,
        endAngle: 90,
        center: ['50%', '75%']
    }
}
```

---

## 5. Scatter & Bubble

**When to use:** Correlation between two variables (scatter), three variables (bubble).

**Requires:** `assets/vendor/highcharts-more.js` for bubble; scatter uses the core.

```javascript
// Scatter
{ chart: { type: 'scatter' },
  xAxis: { title: { text: 'Variable X' } },
  yAxis: { title: { text: 'Variable Y' } },
  series: [{ data: [[1,2],[3,4],[5,1],[7,8]] }]
}

// Bubble
{ chart: { type: 'bubble' },
  series: [{ data: [[9,81,63],[98,5,89],[51,50,73]] }] // [x, y, z]
}
```

---

## 6. Heatmap

**When to use:** Matrix of values, patterns in two dimensions, activity calendars.

**Requires:** `assets/vendor/highcharts-heatmap.js` after the core.

```javascript
{
    chart: { type: 'heatmap' },
    colorAxis: {
        min: 0,
        minColor: '#FFFFFF',
        maxColor: '#c4463a'
    },
    series: [{
        borderWidth: 1,
        data: [[0,0,10],[0,1,19],[1,0,92],[1,1,58]], // [x, y, value]
        dataLabels: { enabled: true, color: '#000' }
    }]
}
```

---

## 7. Treemap & Sunburst

**When to use:** Hierarchies, proportion within categories, budgets.

**Requires:** `assets/vendor/highcharts-treemap.js`; for sunburst, also load `assets/vendor/highcharts-sunburst.js` after treemap.

```javascript
// Treemap
{
    chart: { type: 'treemap' },
    series: [{
        layoutAlgorithm: 'squarified',
        data: [
            { name: 'A', value: 6, colorValue: 1 },
            { name: 'B', value: 3, colorValue: 2 },
            { name: 'C', value: 4, colorValue: 3 }
        ]
    }]
}

// Sunburst (hierarchical with parent/id)
{
    chart: { type: 'sunburst' },
    series: [{
        data: [
            { id: '0', name: 'Root' },
            { id: '1', parent: '0', name: 'Child A', value: 5 },
            { id: '2', parent: '0', name: 'Child B', value: 3 }
        ]
    }]
}
```

---

## 8. Gauge & Solid Gauge

**When to use:** KPIs, progress, status indicators, speedometers.

**Availability:** gauge requires `assets/vendor/highcharts-more.js`. Solid gauge is unavailable offline until `solid-gauge` is pinned; the example below must not be used before that.

```javascript
// Solid Gauge (modern style)
{
    chart: { type: 'solidgauge' },
    pane: {
        startAngle: -90, endAngle: 90,
        background: {
            backgroundColor: '#EEE',
            innerRadius: '60%', outerRadius: '100%',
            shape: 'arc'
        }
    },
    yAxis: { min: 0, max: 100, stops: [
        [0.1, '#55BF3B'], [0.5, '#DDDF0D'], [0.9, '#DF5353']
    ]},
    series: [{ name: 'Progress', data: [73], innerRadius: '60%' }]
}
```

---

## 9. Sankey & Dependency Wheel

**When to use:** Flows, transfers, relationships between entities.

**Availability:** sankey requires `assets/vendor/highcharts-sankey.js`. Dependency wheel is unavailable offline until its module is pinned.

```javascript
// Sankey
{
    chart: { type: 'sankey' },
    series: [{
        keys: ['from', 'to', 'weight'],
        data: [
            ['Brazil', 'USA', 5], ['Brazil', 'Europe', 3],
            ['USA', 'Asia', 2], ['Europe', 'Asia', 1]
        ]
    }]
}
```

---

## 10. Funnel & Pyramid

**When to use:** Conversion funnels, sequential processes with loss.

**Unavailable offline:** requires `funnel`, not pinned yet.

```javascript
{
    chart: { type: 'funnel' },
    plotOptions: { funnel: { neckWidth: '30%', neckHeight: '25%' } },
    series: [{
        data: [
            ['Visitors', 15654], ['Downloads', 4064],
            ['Signup', 1987], ['Purchase', 976], ['Renewal', 846]
        ]
    }]
}
```

---

## 11. Wordcloud

**When to use:** Word frequency, tags, popular terms.

**Unavailable offline:** requires `wordcloud`, not pinned yet.

```javascript
{
    chart: { type: 'wordcloud' },
    series: [{
        data: [
            { name: 'JavaScript', weight: 15 },
            { name: 'Python', weight: 12 },
            { name: 'React', weight: 8 }
        ]
    }]
}
```

---

## 12. Network Graph

**When to use:** Relationships between entities, graphs, social networks.

**Unavailable offline:** requires `networkgraph`, not pinned yet.

```javascript
{
    chart: { type: 'networkgraph' },
    plotOptions: {
        networkgraph: {
            layoutAlgorithm: { enableSimulation: true },
            keys: ['from', 'to']
        }
    },
    series: [{
        data: [['A','B'],['B','C'],['C','D'],['D','A'],['B','D']]
    }]
}
```

---

## 13. Box Plot & Histogram

**When to use:** Statistical distribution, quartiles, outliers.

**Availability:** box plot requires `assets/vendor/highcharts-more.js`. Histogram and bell curve are unavailable offline until `histogram-bellcurve` is pinned.

```javascript
// Box Plot
{
    chart: { type: 'boxplot' },
    series: [{
        data: [
            [760, 801, 848, 895, 965], // [low, q1, median, q3, high]
            [733, 853, 939, 980, 1080]
        ]
    }]
}
```

---

## 14. Stock Charts (Highstock)

**When to use:** Financial data, time series with range selector, navigator.

**Unavailable offline:** requires Highstock, not pinned yet.

```javascript
Highcharts.stockChart('container', {
    rangeSelector: { selected: 1 },
    series: [{
        name: 'AAPL',
        data: [[Date.UTC(2024,0,1), 150], [Date.UTC(2024,0,2), 152], ...],
        tooltip: { valueDecimals: 2 }
    }]
});
```

---

## 15. Maps (Highmaps)

**When to use:** Geographic data, choropleth maps.

**Unavailable offline:** requires Highmaps, not pinned yet, and a local GeoJSON map.

---

## 16. Gantt Chart

**When to use:** Planning, schedules, project management.

**Unavailable offline:** requires Highcharts Gantt, not pinned yet.

---

## 17. Other Types

- **Lollipop**: unavailable offline until `lollipop` is pinned.
- **Dumbbell**: unavailable offline until `dumbbell` and its dependencies are pinned.
- **Timeline**: `assets/vendor/highcharts-timeline.js` — events over time.
- **Venn**: unavailable offline until `venn` is pinned.
- **Waterfall**: unavailable offline until `waterfall` is pinned.
- **Polar / Spider**: requires `assets/vendor/highcharts-more.js`.
- **3D Charts**: unavailable offline until `highcharts-3d` is pinned.

---

## Combining Charts (Dual Axis / Mixed)

```javascript
{
    yAxis: [
        { title: { text: 'Revenue (R$)' } },
        { title: { text: 'Units' }, opposite: true }
    ],
    series: [
        { type: 'column', name: 'Units', data: [...], yAxis: 1 },
        { type: 'spline', name: 'Revenue', data: [...], yAxis: 0 }
    ]
}
```

## Drilldown

**Unavailable offline:** requires `drilldown`, not pinned yet.

```javascript
{
    series: [{
        name: 'Categories',
        data: [
            { name: 'Fruits', y: 55, drilldown: 'fruits' },
            { name: 'Vegetables', y: 25, drilldown: 'vegetables' }
        ]
    }],
    drilldown: {
        series: [
            { id: 'fruits', data: [['Apple',30],['Banana',15],['Orange',10]] },
            { id: 'vegetables', data: [['Carrot',10],['Tomato',8],['Lettuce',7]] }
        ]
    }
}
```
