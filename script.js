// Disability & Employment Data Dashboard
// Adds: dark-mode button theming support (via CSS), populates filters from data,
// robust filtering, zoomed-in default, parent-only initial state, expand-after-apply,
// reliable auto-centering, wider spacing, no-results overlay.

document.addEventListener("DOMContentLoaded", () => {
  const DATA_URL = "data.json";

  // Layout & spacing
  const VIEWPORT_HEIGHT = Math.max(680, window.innerHeight - 64 - 100);
  const NODE_V = 110;          // vertical spacing per row
  const NODE_H = 520;          // horizontal spacing per column (wide = less cramped)
  const START_ZOOM_BOOST = 1.28; // initial zoom closer

  // Palettes
  const palettes = {
    default: d3.schemeSet2,
    colorblind: d3.schemeTableau10,
    "high-contrast": ["#000000", "#e6194b", "#3cb44b", "#4363d8", "#f58231", "#911eb4", "#46f0f0", "#f032e6"]
  };
  let colorScale = d3.scaleOrdinal().range(palettes.default);

  // DOM refs
  const container = d3.select("#treemap-container");
  const legendEl = d3.select("#legend");
  const detailsPanel = document.getElementById("details-panel");
  const sourceDetails = document.getElementById("source-details");
  const modeToggle = document.getElementById("mode-toggle");
  const sidebarToggle = document.getElementById("sidebar-toggle");

  // Filters (sidebar)
  const sourceTypeEl = document.getElementById("source-type-filter");
  const ageEl = document.getElementById("age-filter");
  const rateMinEl = document.getElementById("rate-min");
  const rateMaxEl = document.getElementById("rate-max");
  const yearEl = document.getElementById("year-filter");
  const hqEl = document.getElementById("hq-filter");
  const colorByEl = document.getElementById("color-by");
  const paletteEl = document.getElementById("palette-select");
  const textSizeEl = document.getElementById("text-size");
  const applyFiltersBtn = document.getElementById("apply-filters");
  const resetSidebarBtn = document.getElementById("reset-sidebar");

  // Topbar
  const resetBtn = document.getElementById("reset-btn");
  const expandAllBtn = document.getElementById("expand-all");
  const collapseAllBtn = document.getElementById("collapse-all");
  const exportBtn = document.getElementById("export-csv");

  // Zoom/pan buttons
  const zoomInBtn = document.getElementById("zoom-in");
  const zoomOutBtn = document.getElementById("zoom-out");
  const zoomResetBtn = document.getElementById("zoom-reset");
  const panLeftBtn = document.getElementById("pan-left");
  const panRightBtn = document.getElementById("pan-right");
  const panUpBtn = document.getElementById("pan-up");
  const panDownBtn = document.getElementById("pan-down");

  // State
  let rawData = null;
  let root = null;
  let idCounter = 0;
  let currentDetailsNodeId = null;

  // SVG canvas
  const svg = container.append("svg")
    .attr("id", "treemap-svg")
    .attr("width", "100%")
    .attr("height", VIEWPORT_HEIGHT)
    .attr("role", "img")
    .attr("aria-label", "Disability data tree");

  const gZoom = svg.append("g").attr("class", "g-zoom");
  const gInner = gZoom.append("g").attr("class", "g-inner");

  const zoom = d3.zoom()
    .scaleExtent([0.6, 3.0])
    .on("zoom", (event) => gZoom.attr("transform", event.transform));
  svg.call(zoom);

  // Tree layout: spread siblings & leaves for breathing room
  const tree = d3.tree()
    .nodeSize([NODE_V, NODE_H])
    .separation((a, b) => {
      const sameParent = a.parent === b.parent ? 1.25 : 1.6;
      const leafBonus = (a.children || a._children ? 1 : 1.1) * (b.children || b._children ? 1 : 1.1);
      return sameParent * leafBonus;
    });

  // "No results" overlay
  const noResults = container.append("div")
    .attr("id", "no-results-overlay")
    .style("position","absolute")
    .style("inset","0")
    .style("display","none")
    .style("alignItems","center")
    .style("justifyContent","center")
    .style("fontWeight","700")
    .style("pointerEvents","none")
    .style("color","var(--muted)")
    .html("No results match the current filters.");

  // ------- Utility helpers -------
  const parseRate = (v) => (v === "" || v === null || v === undefined) ? NaN : Number((String(v).replace("%","")).trim());
  const escapeHtml = (s) => (s ?? "").toString().replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  function readableText(bg){
    try{
      const c = d3.color(bg); if(!c) return "#fff";
      const [r,g,b] = [c.r/255,c.g/255,c.b/255];
      const L = 0.2126*lin(r) + 0.7152*lin(g) + 0.0722*lin(b);
      return L > 0.6 ? "#071020" : "#ffffff";
    }catch{return "#fff";}
    function lin(x){ return x<=0.03928 ? x/12.92 : Math.pow((x+0.055)/1.055,2.4); }
  }
  function normalizeStr(s){
    return String(s || "")
      .toLowerCase()
      .replace(/\u2013|\u2014/g, "-")  // en/em dash → hyphen (for year ranges)
      .replace(/[\/]/g, "/")          // normalize slashes
      .replace(/\s+/g, " ")           // collapse spaces
      .trim();
  }
  function colorKey(d, colorBy){
    const det = d.data.details || {};
    if(colorBy === "Source Type") return d.parent ? (d.parent.data.name || "Unknown") : "Unknown";
    return det[colorBy] || "Not Available";
  }
  const nodeFillColor = (d) => colorScale(colorKey(d, colorByEl.value));

  // ------- Populate filters from the actual data -------
  function populateFilters(data){
    const setOptions = (selId, values, keepSelection=true) => {
      const sel = document.getElementById(selId);
      const prev = sel.value;
      sel.innerHTML = "";
      values.forEach(v => {
        const opt = document.createElement("option");
        opt.value = v;
        opt.textContent = v;
        sel.appendChild(opt);
      });
      if(keepSelection && values.includes(prev)) sel.value = prev;
    };
    const uniq = arr => Array.from(new Set(arr));
    const norm = s => String(s||"").trim();

    const cats = (data.children||[]);

    // Source Type: from level-1 category names
    const srcTypes = ["All"].concat(
      uniq(cats.map(c => norm(c.name))).sort((a,b)=>a.localeCompare(b))
    );
    setOptions("source-type-filter", srcTypes);

    // Age
    const ages = uniq(
      cats.flatMap(c => (c.children||[]).map(s => norm((s.details||{}).Age)))
         .filter(Boolean)
    ).sort((a,b)=>{
      const an = parseInt(a); const bn = parseInt(b);
      if(isNaN(an)||isNaN(bn)) return a.localeCompare(b);
      return an-bn;
    });
    setOptions("age-filter", ["All", ...ages]);

    // Data Year: extract 4-digit years from ranges as well
    const yearRE = /\b(19|20)\d{2}\b/g;
    const years = uniq(
      cats.flatMap(c => (c.children||[]).flatMap(s => {
        const dy = norm((s.details||{}).DataYear);
        return Array.from(dy.matchAll(yearRE), m => m[0]);
      }))
    ).sort((a,b)=>Number(b)-Number(a));
    setOptions("year-filter", ["All", ...years]);

    // HQ
    const hqs = uniq(
      cats.flatMap(c => (c.children||[]).map(s => norm((s.details||{}).HQ)))
         .filter(Boolean)
    ).sort((a,b)=>a.localeCompare(b));
    setOptions("hq-filter", ["All", ...hqs]);
  }

  // ------- Data load -------
  d3.json(DATA_URL).then(data => {
    rawData = data;
    populateFilters(rawData);           // build dropdowns from real data
    applyPalette(paletteEl.value || "default");
    wireUI();
    renderAll({ recenter: true, expandAfterFilter: false, zoomBoost: START_ZOOM_BOOST });
    window.addEventListener("resize", () => autoCenterBBox(500));
  }).catch(err => {
    console.error("Failed to load data.json:", err);
    container.append("div").text("Failed to load data.json. See console for details.");
  });

  // ------- Filtering (robust) -------
  function getFilteredData(){
    const selectedType = sourceTypeEl.value;
    const selectedAge = ageEl.value;
    const rateMin = rateMinEl.value !== "" ? parseFloat(rateMinEl.value) : null;
    const rateMax = rateMaxEl.value !== "" ? parseFloat(rateMaxEl.value) : null;
    const selectedYear = yearEl.value;
    const selectedHq = hqEl.value;

    const nType = normalizeStr(selectedType);
    const nYear = normalizeStr(selectedYear);
    const nHQ   = normalizeStr(selectedHq);

    const copy = JSON.parse(JSON.stringify(rawData || { name:"All Data Sources", children:[] }));
    let cats = Array.isArray(copy.children) ? copy.children : [];

    // Source Type — substring, normalized
    if(selectedType !== "All"){
      cats = cats.filter(c => normalizeStr(c.name).includes(nType));
    }

    cats.forEach(cat => {
      cat.children = (cat.children || []).filter(src => {
        const d = src.details || {};

        // Age (exact string match on canonical values)
        if(selectedAge !== "All" && normalizeStr(d.Age) !== normalizeStr(selectedAge)) return false;

        // Employment rate range
        const rate = parseRate(d.EmploymentRate);
        if(rateMin !== null && (isNaN(rate) || rate < rateMin)) return false;
        if(rateMax !== null && (isNaN(rate) || rate > rateMax)) return false;

        // Year — substring match to handle ranges ("2016-2020", "2020–2022")
        if(selectedYear !== "All"){
          const y = normalizeStr(d.DataYear);
          if(!y.includes(nYear)) return false;
        }

        // HQ — normalized compare
        if(selectedHq !== "All" && normalizeStr(d.HQ) !== nHQ) return false;

        return true;
      });
    });

    const nonEmpty = cats.filter(c => Array.isArray(c.children) && c.children.length > 0);
    return { name: copy.name || "All Data Sources", children: nonEmpty };
  }

  // ------- Render -------
  function renderAll({ recenter=true, expandAfterFilter=false, zoomBoost=1.0 } = {}){
    const filtered = getFilteredData();

    // No results UX
    const hasAny = (filtered.children && filtered.children.length > 0);
    noResults.style("display", hasAny ? "none" : "flex");

    root = d3.hierarchy(filtered, d => d.children);
    idCounter = 0; root.each(d => d.id = ++idCounter);

    // Initial state: keep ONLY parents visible (depth 1); collapse deeper
    root.each(d => {
      if(d.depth >= 1 && d.children){
        d._children = d.children;
        d.children = null;
      }
    });

    draw();
    if(expandAfterFilter && hasAny){ expandAll(false); }
    if(recenter && hasAny) autoCenterBBox(600, zoomBoost);
  }

  function draw(){
    tree.nodeSize([NODE_V, NODE_H]);
    tree(root);

    const nodes = root.descendants().filter(d => d.depth > 0);

    // Dynamic node box from text length
    const fontSize = parseInt(textSizeEl.value,10) || 12;
    nodes.forEach(d => {
      const txt = d.data.name || "";
      const width = Math.max(180, Math.min(620, Math.round(txt.length * (fontSize * 0.6) + 32)));
      const lines = Math.max(1, Math.min(6, Math.ceil((txt.length * (fontSize * 0.6)) / width)));
      const height = Math.max(36, Math.round(lines * fontSize * 1.2 + 12));
      d.data._labelWidth = width;
      d.data._labelHeight = height;
    });

    // LINKS (depth > 1; no root-to-level1)
    const links = root.descendants().filter(d => d.depth > 1);
    const linkSel = gInner.selectAll("path.link").data(links, d => d.id);

    const linkEnter = linkSel.enter().append("path")
      .attr("class","link")
      .attr("stroke-opacity",0)
      .attr("d", d => edgePath(d.parent, d));

    linkEnter.transition().duration(280).attr("stroke-opacity",0.25);

    linkSel.merge(linkEnter)
      .transition().duration(280)
      .attr("d", d => edgePath(d.parent, d));

    linkSel.exit().transition().duration(160).attr("stroke-opacity",0).remove();

    // NODES
    const nodeSel = gInner.selectAll("g.node").data(nodes, d => d.id);

    const nodeEnter = nodeSel.enter().append("g")
      .attr("class","node")
      .attr("transform", d => `translate(${d.y},${d.x})`)
      .attr("role","button").attr("tabindex",0)
      .attr("aria-label", d => d.data.name || "Node")
      .on("click", (_ev,d) => onNodeClick(d))
      .on("keydown", (ev,d) => { if(ev.key==="Enter"||ev.key===" "){ ev.preventDefault(); onNodeClick(d); }});

    // Rect FIRST so text sits on top
    nodeEnter.append("rect")
      .attr("class","node-box")
      .attr("x", d => -(d.data._labelWidth/2))
      .attr("y", d => -(d.data._labelHeight/2))
      .attr("width", d => d.data._labelWidth)
      .attr("height", d => d.data._labelHeight)
      .attr("rx",10).attr("ry",10)
      .style("fill", d => nodeFillColor(d))
      .style("stroke","rgba(0,0,0,0.06)");

    nodeEnter.append("foreignObject")
      .attr("x", d => -(d.data._labelWidth/2))
      .attr("y", d => -(d.data._labelHeight/2))
      .attr("width", d => d.data._labelWidth)
      .attr("height", d => d.data._labelHeight)
      .append("xhtml:div")
      .style("font-size", `${fontSize}px`)
      .style("line-height","1.15")
      .style("word-wrap","break-word")
      .style("padding","6px")
      .style("text-align","center")
      .style("pointer-events","none")
      .style("color", d => readableText(nodeFillColor(d)))
      .html(d => `<div>${escapeHtml(d.data.name || "")}</div>`);

    const nodeMerge = nodeEnter.merge(nodeSel);
    nodeMerge.transition().duration(280).attr("transform", d => `translate(${d.y},${d.x})`);

    nodeMerge.select("rect.node-box")
      .transition().duration(240)
      .attr("x", d => -(d.data._labelWidth/2))
      .attr("y", d => -(d.data._labelHeight/2))
      .attr("width", d => d.data._labelWidth)
      .attr("height", d => d.data._labelHeight)
      .style("fill", d => nodeFillColor(d));

    nodeMerge.select("foreignObject")
      .transition().duration(240)
      .attr("x", d => -(d.data._labelWidth/2))
      .attr("y", d => -(d.data._labelHeight/2))
      .attr("width", d => d.data._labelWidth)
      .attr("height", d => d.data._labelHeight)
      .select("div")
      .style("font-size", `${fontSize}px`)
      .style("color", d => readableText(nodeFillColor(d)));

    nodeSel.exit().transition().duration(160).style("opacity",0).remove();

    drawLegend(colorByEl.value);
  }

  function onNodeClick(d){
    const isParent = (d.children && d.children.length) || (d._children && d._children.length);
    if(isParent){
      if(d.children){ d._children = d.children; d.children = null; }
      else { d.children = d._children; d._children = null; }
      draw(); // no recenter on single toggle
    }else{
      if(currentDetailsNodeId === d.id) hideDetails();
      else showDetails(d);
    }
  }

  function showDetails(d){
    const det = d.data.details || {};
    let html = `<h3>${escapeHtml(d.data.name || "Unnamed")}</h3>`;
    if(det.SourceLink) html += `<p><strong>Source Link:</strong> <a href="${escapeHtml(det.SourceLink)}" target="_blank" rel="noopener noreferrer">${escapeHtml(det.SourceLink)}</a></p>`;
    html += `<p><strong>Age:</strong> ${escapeHtml(det.Age || "Not Available")}</p>`;
    html += `<p><strong>Employment Rate:</strong> ${isNaN(det.EmploymentRate)||det.EmploymentRate==="" ? "Not Available" : det.EmploymentRate + "%"}</p>`;
    html += `<p><strong>Data Years:</strong> ${escapeHtml(det.DataYear || "Not Available")}</p>`;
    html += `<p><strong>HQ:</strong> ${escapeHtml(det.HQ || "Not Available")}</p>`;
    html += `<p><strong>Disability Category:</strong> ${escapeHtml(det.DisabilityCategory || "Not Available")}</p>`;
    ["RaceEthnicity","RawDataSource","Collaboration"].forEach(k => { if(det[k]) html += `<p><strong>${k}:</strong> ${escapeHtml(det[k])}</p>`; });
    sourceDetails.innerHTML = html;
    detailsPanel.classList.add("open");
    detailsPanel.setAttribute("aria-hidden","false");
    currentDetailsNodeId = d.id;
  }
  function hideDetails(){
    detailsPanel.classList.remove("open");
    detailsPanel.setAttribute("aria-hidden","true");
    currentDetailsNodeId = null;
  }
  document.getElementById("close-details").addEventListener("click", hideDetails);

  // Edge path: parent right → child left
  function edgePath(parent, child){
    const pw = parent.data._labelWidth || 120;
    const cw = child.data._labelWidth || 120;
    const startX = parent.y + pw/2, startY = parent.x;
    const endX = child.y - cw/2, endY = child.x;
    const midX = (startX + endX)/2;
    return `M ${startX} ${startY} C ${midX} ${startY}, ${midX} ${endY}, ${endX} ${endY}`;
  }

  // Legend
  function drawLegend(colorBy){
    if(!root) return;
    const nodes = root.descendants().filter(d => d.depth > 0);
    const values = Array.from(new Set(nodes.map(d => colorKey(d, colorBy))));
    colorScale.domain(values);
    legendEl.html("");
    const ul = legendEl.append("ul").attr("class","legend-list");
    values.forEach(v => {
      const li = ul.append("li").attr("class","legend-item");
      li.append("span").attr("class","legend-color").style("background", colorScale(v));
      li.append("span").text(v);
    });
  }

  // Auto-center using group BBox; optional zoomBoost
  function autoCenterBBox(duration=600, zoomBoost=1.0){
    try{
      svg.interrupt(); // cancel any in-flight zoom transitions
      const bbox = gInner.node().getBBox();
      const innerW = document.querySelector("#treemap-container").clientWidth - 16;
      const innerH = document.querySelector("#treemap-container").clientHeight - 16 || VIEWPORT_HEIGHT - 40;

      const pad = 60;
      let scale = Math.min(2.4, Math.max(0.6,
        Math.min((innerW - pad)/Math.max(1,bbox.width), (innerH - pad)/Math.max(1,bbox.height))
      ));
      scale = Math.min(3.0, Math.max(0.6, scale * zoomBoost));

      const centerX = bbox.x + bbox.width/2;
      const centerY = bbox.y + bbox.height/2;

      const tx = (innerW/2 - centerX*scale);
      const ty = (innerH/2 - centerY*scale);

      const t = d3.zoomIdentity.translate(tx, ty).scale(scale);
      svg.transition().duration(duration).call(zoom.transform, t);
    }catch(e){
      // ignore if bbox not ready yet
    }
  }

  // Expand / Collapse all
  function expandAll(recenter = true){
    if(!root) return;
    root.each(d => { if(d._children){ d.children = d._children; d._children = null; } });
    draw(); if(recenter) autoCenterBBox(500);
  }
  function collapseAll(){
    if(!root) return;
    root.each(d => {
      if(d.children && d.depth >= 1){
        d._children = d.children;
        collapseRec(d._children);
        d.children = null;
      }
    });
    draw(); autoCenterBBox(500, START_ZOOM_BOOST);
  }
  function collapseRec(list){
    list.forEach(n => {
      if(n.children){ n._children = n.children; collapseRec(n._children); n.children = null; }
    });
  }

  // Palette
  function applyPalette(name){ colorScale = d3.scaleOrdinal().range(palettes[name] || palettes.default); }

  // Export CSV
  function exportCSV(){
    if(!root) return alert("No data to export");
    const rows = root.descendants().filter(d => d.depth > 0).map(d => {
      const r = { Name: d.data.name || "" };
      const det = d.data.details || {}; Object.keys(det).forEach(k => r[k] = det[k]);
      return r;
    });
    if(!rows.length) return alert("No rows to export");
    const keys = Array.from(new Set(rows.flatMap(r => Object.keys(r))));
    const csv = [keys.join(",")].concat(rows.map(r =>
      keys.map(k => `"${String(r[k]||"").replace(/"/g,'""')}"`).join(",")
    )).join("\n");
    const blob = new Blob([csv], { type:"text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "filtered_sources.csv"; a.click(); URL.revokeObjectURL(url);
  }

  // Wire UI
  function wireUI(){
    sidebarToggle.addEventListener("click", () => {
      document.getElementById("left-sidebar").classList.toggle("collapsed");
    });

    modeToggle.addEventListener("click", () => {
      document.body.classList.toggle("dark");
      modeToggle.textContent = document.body.classList.contains("dark") ? "Light" : "Dark";
    });

    // Apply expands results and recenters
    applyFiltersBtn.addEventListener("click", () => {
      renderAll({ recenter:true, expandAfterFilter:true });
    });

    resetSidebarBtn.addEventListener("click", () => {
      sourceTypeEl.value="All"; ageEl.value="All"; rateMinEl.value=""; rateMaxEl.value="";
      yearEl.value="All"; hqEl.value="All"; colorByEl.value="Source Type"; paletteEl.value="default"; textSizeEl.value="12";
      applyPalette(paletteEl.value);
      hideDetails();
      renderAll({ recenter:true, expandAfterFilter:false, zoomBoost:START_ZOOM_BOOST });
    });

    resetBtn.addEventListener("click", () => {
      sourceTypeEl.value="All"; ageEl.value="All"; rateMinEl.value=""; rateMaxEl.value="";
      yearEl.value="All"; hqEl.value="All"; colorByEl.value="Source Type"; paletteEl.value="default"; textSizeEl.value="12";
      applyPalette(paletteEl.value);
      hideDetails();
      renderAll({ recenter:true, expandAfterFilter:false, zoomBoost:START_ZOOM_BOOST });
    });

    expandAllBtn.addEventListener("click", () => expandAll(true));
    collapseAllBtn.addEventListener("click", collapseAll);
    exportBtn.addEventListener("click", exportCSV);

    paletteEl.addEventListener("change", () => { applyPalette(paletteEl.value); draw(); });
    colorByEl.addEventListener("change", () => draw());
    textSizeEl.addEventListener("input", () => draw());

    const pan = (dx,dy) => svg.transition().call(zoom.translateBy, dx, dy);
    const step = 80;
    zoomInBtn.addEventListener("click", () => svg.transition().call(zoom.scaleBy, 1.2));
    zoomOutBtn.addEventListener("click", () => svg.transition().call(zoom.scaleBy, 0.8));
    zoomResetBtn.addEventListener("click", () => svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity));
    panLeftBtn.addEventListener("click", () => pan(step,0));
    panRightBtn.addEventListener("click", () => pan(-step,0));
    panUpBtn.addEventListener("click", () => pan(0,step));
    panDownBtn.addEventListener("click", () => pan(0,-step));

    [rateMinEl, rateMaxEl].forEach(el =>
      el.addEventListener("keydown", (ev) => { if(ev.key==="Enter") renderAll({ recenter:true, expandAfterFilter:true }); })
    );
  }
});
