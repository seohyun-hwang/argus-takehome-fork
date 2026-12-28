import type { AiSummaryResponse } from "./api";
import { CATEGORY_LABELS, type GraphColorPalette } from "./appearanceSettings";
import { formatDateTimeWithZone } from "./dateFormatting";
import type { PlanDocument } from "./documentStore";
import { formatCompactDollars, formatDollars, formatPercentage } from "./formatting";
import type {
    ExploreResponse,
    PlanMetrics,
    WhatIfCategory,
    WhatIfResult,
} from "./types";

export interface PdfAuthorInfo {
    username: string;
    displayName?: string;
}

export interface PdfDocumentSnapshot {
    explorationData: ExploreResponse | null;
    aiSummary: AiSummaryResponse | null;
}

export interface UnifiedPdfExportInput {
    document: PlanDocument;
    author: PdfAuthorInfo;
    explorationData?: ExploreResponse | null;
    aiSummary?: AiSummaryResponse | null;
}

const SNAPSHOT_KEY_PREFIX = "retirement_explorer_pdf_snap_v2_";
const CATEGORIES: WhatIfCategory[] = ["spending_step", "allocation_step", "glidepath"];

export function savePdfDocumentSnapshot(
    documentId: string,
    snapshot: PdfDocumentSnapshot,
): void {
    if (typeof window === "undefined") return;
    try {
        const trimmedExploration = snapshot.explorationData
            ? {
                ...snapshot.explorationData,
                results: snapshot.explorationData.results.slice(0, 150),
            }
            : null;

        const payload: PdfDocumentSnapshot = {
            explorationData: trimmedExploration,
            aiSummary: snapshot.aiSummary,
        };
        window.localStorage.setItem(`${SNAPSHOT_KEY_PREFIX}${documentId}`, JSON.stringify(payload));
    } catch {
        // Ignore storage quota errors
    }
}

export function loadPdfDocumentSnapshot(documentId: string): PdfDocumentSnapshot | null {
    if (typeof window === "undefined") return null;
    try {
        const raw = window.localStorage.getItem(`${SNAPSHOT_KEY_PREFIX}${documentId}`);
        return raw ? (JSON.parse(raw) as PdfDocumentSnapshot) : null;
    } catch {
        return null;
    }
}

export function deletePdfDocumentSnapshots(documentIds: string[]): void {
    if (typeof window === "undefined") return;
    for (const id of documentIds) {
        window.localStorage.removeItem(`${SNAPSHOT_KEY_PREFIX}${id}`);
    }
}

function escapeHtml(text: string): string {
    return text
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;");
}

function getPrintBaselineColor(hex: string): string {
    const clean = hex.replace("#", "").trim();
    if (!/^[0-9a-fA-F]{6}$/.test(clean)) return "#0F172A";
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const luminance = 0.299 * r + 0.587 * g + 0.114 * b;
    return luminance > 200 ? "#0F172A" : hex;
}

function computeOlsLine(
    points: Array<{ x: number; y: number }>,
    minDomainX: number,
    maxDomainX: number,
): { startX: number; startY: number; endX: number; endY: number } | null {
    if (points.length < 2) return null;
    const meanX = points.reduce((sum, p) => sum + p.x, 0) / points.length;
    const meanY = points.reduce((sum, p) => sum + p.y, 0) / points.length;
    let num = 0;
    let den = 0;
    for (const p of points) {
        const dx = p.x - meanX;
        num += dx * (p.y - meanY);
        den += dx * dx;
    }
    if (den < 1e-10) return null;
    const slope = num / den;
    const intercept = meanY - slope * meanX;
    return {
        startX: minDomainX,
        startY: slope * minDomainX + intercept,
        endX: maxDomainX,
        endY: slope * maxDomainX + intercept,
    };
}

function buildPdfScatterChartSvg(
    results: WhatIfResult[],
    baselineMetrics: PlanMetrics,
    successThreshold: number,
    topRecommendationId: string | null,
    graphColors: GraphColorPalette,
): string {
    const width = 720;
    const height = 248;
    const pad = { top: 16, right: 20, bottom: 36, left: 68 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    const xs = [
        baselineMetrics.success_rate,
        successThreshold,
        ...results.map((item) => item.metrics.success_rate),
    ];
    const ys = [
        baselineMetrics.median_ending_balance,
        ...results.map((item) => item.metrics.median_ending_balance),
    ];

    const rawMinX = Math.min(...xs);
    const rawMaxX = Math.max(...xs);
    const spanX = Math.max(0.05, rawMaxX - rawMinX);
    const minX = Math.max(0, rawMinX - spanX * 0.08);
    const maxX = Math.min(1, rawMaxX + spanX * 0.08);

    const rawMinY = Math.min(...ys);
    const rawMaxY = Math.max(...ys);
    const spanY = Math.max(50_000, rawMaxY - rawMinY);
    const minY = Math.max(0, rawMinY - spanY * 0.1);
    const maxY = rawMaxY + spanY * 0.1;

    const mapX = (rate: number) =>
        pad.left + ((rate - minX) / Math.max(1e-6, maxX - minX)) * plotW;
    const mapY = (dollars: number) =>
        pad.top + plotH - ((dollars - minY) / Math.max(1e-6, maxY - minY)) * plotH;

    const baselineColor = getPrintBaselineColor(graphColors.baseline);
    const thresholdX = Math.min(pad.left + plotW, Math.max(pad.left, mapX(successThreshold)));
    const baselineX = mapX(baselineMetrics.success_rate);
    const baselineY = mapY(baselineMetrics.median_ending_balance);

    const tickCount = 4;
    const hGrid = Array.from({ length: tickCount + 1 }, (_, i) => {
        const val = minY + ((maxY - minY) * i) / tickCount;
        const y = mapY(val);
        return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${pad.left + plotW}" y2="${y.toFixed(1)}" stroke="#e2e8f0" stroke-width="0.8" />
      <text x="${pad.left - 8}" y="${(y + 3.5).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="9.5">${escapeHtml(formatCompactDollars(val))}</text>`;
    }).join("");

    const vGrid = Array.from({ length: tickCount + 1 }, (_, i) => {
        const val = minX + ((maxX - minX) * i) / tickCount;
        const x = mapX(val);
        return `<line x1="${x.toFixed(1)}" y1="${pad.top}" x2="${x.toFixed(1)}" y2="${pad.top + plotH}" stroke="#f1f5f9" stroke-width="0.8" />
      <text x="${x.toFixed(1)}" y="${pad.top + plotH + 15}" text-anchor="middle" fill="#64748b" font-size="9.5">${escapeHtml(formatPercentage(val, 0))}</text>`;
    }).join("");

    const trendLines = CATEGORIES.map((cat) => {
        const pts = results
            .filter((item) => item.option.category === cat)
            .map((item) => ({ x: item.metrics.success_rate, y: item.metrics.median_ending_balance }));
        const line = computeOlsLine(pts, minX, maxX);
        if (!line) return "";
        return `<line x1="${mapX(line.startX).toFixed(1)}" y1="${mapY(line.startY).toFixed(1)}" x2="${mapX(line.endX).toFixed(1)}" y2="${mapY(line.endY).toFixed(1)}" stroke="${graphColors[cat]}" stroke-width="1.6" stroke-dasharray="5 3" stroke-opacity="0.78" />`;
    }).join("");

    const pointsMarkup = results
        .map((item) => {
            const x = mapX(item.metrics.success_rate).toFixed(1);
            const y = mapY(item.metrics.median_ending_balance).toFixed(1);
            const color = graphColors[item.option.category];
            const fillOpacity = item.metrics.meets_target ? "0.9" : "0.34";
            const stroke = item.metrics.meets_target ? "#ffffff" : color;
            const isTop = item.option.id === topRecommendationId;
            const ring = isTop
                ? `<circle cx="0" cy="0" r="8" fill="none" stroke="#059669" stroke-width="1.8" />`
                : "";

            let shape = `<circle cx="0" cy="0" r="3.8" fill="${color}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="0.9" />`;
            if (item.option.category === "allocation_step") {
                shape = `<rect x="-3.4" y="-3.4" width="6.8" height="6.8" rx="0.8" fill="${color}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="0.9" />`;
            } else if (item.option.category === "glidepath") {
                shape = `<polygon points="0,-4.4 4.2,3.4 -4.2,3.4" fill="${color}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-width="0.9" />`;
            }

            return `<g transform="translate(${x},${y})">${ring}${shape}</g>`;
        })
        .join("");

    const labelAnchorRight = thresholdX > pad.left + plotW - 76;

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" style="display:block;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <defs>
      <clipPath id="pdf-plot-clip">
        <rect x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" />
      </clipPath>
    </defs>
    <rect x="${thresholdX.toFixed(1)}" y="${pad.top}" width="${Math.max(0, pad.left + plotW - thresholdX).toFixed(1)}" height="${plotH}" fill="#ecfdf5" opacity="0.8" />
    ${hGrid}
    ${vGrid}
    <rect x="${pad.left}" y="${pad.top}" width="${plotW}" height="${plotH}" fill="none" stroke="#cbd5e1" stroke-width="0.9" />
    <line x1="${thresholdX.toFixed(1)}" y1="${pad.top}" x2="${thresholdX.toFixed(1)}" y2="${pad.top + plotH}" stroke="#059669" stroke-width="1.3" stroke-dasharray="4 3" />
    <text x="${(labelAnchorRight ? thresholdX - 5 : thresholdX + 5).toFixed(1)}" y="${pad.top + 11}" text-anchor="${labelAnchorRight ? "end" : "start"}" fill="#047857" font-size="9.5" font-weight="600">Target ${escapeHtml(formatPercentage(successThreshold, 0))}</text>
    <g clip-path="url(#pdf-plot-clip)">
      <line x1="${baselineX.toFixed(1)}" y1="${pad.top}" x2="${baselineX.toFixed(1)}" y2="${pad.top + plotH}" stroke="${baselineColor}" stroke-opacity="0.4" stroke-dasharray="2 3" />
      <line x1="${pad.left}" y1="${baselineY.toFixed(1)}" x2="${pad.left + plotW}" y2="${baselineY.toFixed(1)}" stroke="${baselineColor}" stroke-opacity="0.4" stroke-dasharray="2 3" />
      ${trendLines}
      ${pointsMarkup}
      <g transform="translate(${baselineX.toFixed(1)},${baselineY.toFixed(1)})">
        <polygon points="0,-6.5 6.5,0 0,6.5 -6.5,0" fill="${baselineColor}" stroke="#ffffff" stroke-width="1.4" />
      </g>
    </g>
    <text x="${(pad.left + plotW / 2).toFixed(1)}" y="${height - 5}" text-anchor="middle" fill="#334155" font-size="10.5" font-weight="600">Retirement Survival Probability</text>
    <text x="15" y="${(pad.top + plotH / 2).toFixed(1)}" text-anchor="middle" fill="#334155" font-size="10.5" font-weight="600" transform="rotate(-90, 15, ${(pad.top + plotH / 2).toFixed(1)})">Median Ending Balance (P50)</text>
  </svg>`;
}

export function exportDocumentPdf(input: UnifiedPdfExportInput): void {
    if (typeof window === "undefined") return;

    const { document: planDoc, author } = input;
    const cachedSnapshot = loadPdfDocumentSnapshot(planDoc.id);
    const exploration = input.explorationData ?? cachedSnapshot?.explorationData ?? null;
    const aiSummary = input.aiSummary ?? cachedSnapshot?.aiSummary ?? null;

    const { plan, settings } = planDoc;
    const totalPortfolio = plan.initial_cash + plan.initial_bonds + plan.initial_equities;
    const withdrawalRate = totalPortfolio > 0 ? plan.annual_spending / totalPortfolio : 0;
    const displayName = author.displayName?.trim() || author.username;
    const baseMetrics = exploration?.base_metrics ?? null;
    const allResults = exploration?.results ?? [];
    const topResults = allResults.slice(0, 10);
    const topPick =
        allResults.find((item) => item.option.id === exploration?.top_recommendation_id) ??
        allResults[0] ??
        null;

    const baselinePrintColor = getPrintBaselineColor(settings.graphColors.baseline);
    const createdText = formatDateTimeWithZone(planDoc.createdAt);
    const updatedText = formatDateTimeWithZone(planDoc.updatedAt);

    const chartHtml =
        baseMetrics && allResults.length > 0
            ? `
        ${buildPdfScatterChartSvg(
                allResults,
                baseMetrics,
                plan.success_threshold,
                exploration?.top_recommendation_id ?? topPick?.option.id ?? null,
                settings.graphColors,
            )}
        <div class="legend">
          <span><i class="dot" style="background:${settings.graphColors.spending_step}"></i>Spending Step</span>
          <span><i class="sq" style="background:${settings.graphColors.allocation_step}"></i>Allocation Shift</span>
          <span><i class="tri" style="border-bottom-color:${settings.graphColors.glidepath}"></i>Equity Glidepath</span>
          <span><i class="dia" style="background:${baselinePrintColor}"></i>Baseline Plan</span>
          <span><i class="ring"></i>Top Recommendation</span>
        </div>
      `
            : `<div class="empty-box">Open this document in the workspace once to compute live Monte Carlo outcomes and render the trade-off scatter plot.</div>`;

    const kpiHtml = baseMetrics
        ? `
      <div class="kpi-grid">
        <div class="kpi"><span>Survival Rate</span><strong>${escapeHtml(formatPercentage(baseMetrics.success_rate, 1))}</strong></div>
        <div class="kpi"><span>Median Ending (P50)</span><strong>${escapeHtml(formatDollars(baseMetrics.median_ending_balance))}</strong></div>
        <div class="kpi"><span>Downside (P10)</span><strong>${escapeHtml(formatDollars(baseMetrics.p10_ending_balance))}</strong></div>
        <div class="kpi"><span>Mean Shortfall</span><strong>${escapeHtml(formatDollars(baseMetrics.mean_shortfall))}</strong></div>
      </div>
      ${
            topPick
                ? `<div class="highlight"><strong>Top Ranked Adjustment:</strong> ${escapeHtml(topPick.option.label)} · ${escapeHtml(CATEGORY_LABELS[topPick.option.category].fullLabel)} (Year ${topPick.option.year}) · ${escapeHtml(formatPercentage(topPick.metrics.success_rate, 1))} survival</div>`
                : ""
        }
    `
        : `<div class="empty-box">Simulation metrics are not cached yet. Open the workspace once and export again to populate live KPIs.</div>`;

    const summaryHtml = aiSummary
        ? `
      <div class="summary-stack">
        <div class="summary-box">
          <h3>Simple Overview</h3>
          <p>${escapeHtml(aiSummary.layman_summary)}</p>
        </div>
        <div class="summary-box tech">
          <h3>Financial Technical Analysis</h3>
          <p>${escapeHtml(aiSummary.technical_summary)}</p>
        </div>
      </div>
    `
        : `<div class="empty-box">AI summaries are not cached yet. Open the workspace to generate Simple and Technical overviews before exporting.</div>`;

    const bestByCategoryHtml =
        allResults.length > 0
            ? `
        <div class="cat-grid">
          ${CATEGORIES.map((category) => {
                const best = allResults.find((item) => item.option.category === category);
                const color = settings.graphColors[category];
                if (!best) {
                    return `<div class="cat-card" style="border-top-color:${color}"><span>${escapeHtml(CATEGORY_LABELS[category].fullLabel)}</span><strong>—</strong><small>No matching option</small></div>`;
                }
                return `<div class="cat-card" style="border-top-color:${color}">
              <span>Best ${escapeHtml(CATEGORY_LABELS[category].fullLabel)}</span>
              <strong>${escapeHtml(best.option.label)}</strong>
              <small>${escapeHtml(formatPercentage(best.metrics.success_rate, 1))} survival · P50 ${escapeHtml(formatCompactDollars(best.metrics.median_ending_balance))}</small>
            </div>`;
            }).join("")}
        </div>
      `
            : "";

    const topTableHtml =
        topResults.length > 0
            ? `
        <table class="options-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Adjustment Option</th>
              <th>Category</th>
              <th class="num">Year</th>
              <th class="num">Survival</th>
              <th class="num">Median (P50)</th>
              <th class="num">Downside (P10)</th>
              <th class="num">Shortfall</th>
              <th class="center">Target</th>
            </tr>
          </thead>
          <tbody>
            ${topResults
                .map((item, idx) => {
                    const isTop = idx === 0;
                    const catColor = settings.graphColors[item.option.category];
                    return `<tr class="${isTop ? "top-row" : ""}">
                  <td>${idx + 1}</td>
                  <td>${escapeHtml(item.option.label)}</td>
                  <td><span class="cat-pill" style="color:${catColor};border-color:${catColor}55;background:${catColor}14">${escapeHtml(CATEGORY_LABELS[item.option.category].shortLabel)}</span></td>
                  <td class="num">${item.option.year}</td>
                  <td class="num">${escapeHtml(formatPercentage(item.metrics.success_rate, 1))}</td>
                  <td class="num">${escapeHtml(formatCompactDollars(item.metrics.median_ending_balance))}</td>
                  <td class="num">${escapeHtml(formatCompactDollars(item.metrics.p10_ending_balance))}</td>
                  <td class="num">${escapeHtml(formatCompactDollars(item.metrics.mean_shortfall))}</td>
                  <td class="center"><span class="badge ${item.metrics.meets_target ? "ok" : "miss"}">${item.metrics.meets_target ? "Met" : "Below"}</span></td>
                </tr>`;
                })
                .join("")}
          </tbody>
        </table>
      `
            : `<div class="empty-box">No ranked what-if options cached yet. Open the workspace once to run the sensitivity sweep.</div>`;

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(planDoc.title)}</title>
  <style>
    @page { size: letter portrait; margin: 0; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html, body {
      margin: 0;
      padding: 0;
      width: 8.5in;
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .sheet {
      width: 8.5in;
      height: 10.96in;
      padding: 0.42in 0.5in 0.34in;
      display: flex;
      flex-direction: column;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
    }
    .sheet:last-child {
      page-break-after: auto;
      break-after: auto;
    }
    .doc-header {
      text-align: center;
      border-bottom: 2px solid #4f46e5;
      padding-bottom: 10px;
      margin-bottom: 13px;
    }
    .doc-header h1 {
      font-size: 19px;
      line-height: 1.2;
      margin: 0 0 3px;
      color: #0f172a;
    }
    .doc-header .sub {
      font-size: 10.5px;
      color: #475569;
      margin: 0 auto 6px;
      max-width: 6.6in;
    }
    .doc-header .meta {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 4px 12px;
      font-size: 9px;
      color: #64748b;
    }
    .cont-header {
      text-align: center;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 7px;
      margin-bottom: 13px;
    }
    .cont-header strong {
      display: block;
      font-size: 12px;
      color: #1e293b;
    }
    .cont-header span {
      font-size: 9px;
      color: #64748b;
    }
    h2 {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #312e81;
      margin: 12px 0 6px;
    }
    h2.first { margin-top: 0; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }
    .kpi {
      border: 1px solid #cbd5e1;
      border-radius: 7px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .kpi span {
      display: block;
      font-size: 8px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
    }
    .kpi strong {
      display: block;
      margin-top: 2px;
      font-size: 13.5px;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
    }
    .highlight {
      margin-top: 7px;
      border: 1px solid #c7d2fe;
      background: #eef2ff;
      color: #1e1b4b;
      border-radius: 6px;
      padding: 6px 10px;
      font-size: 9.5px;
    }
    .chart-frame {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px 7px;
      background: #ffffff;
    }
    .legend {
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 12px;
      font-size: 8.5px;
      color: #475569;
    }
    .legend span { display: inline-flex; align-items: center; gap: 4px; }
    .legend .dot { display: inline-block; width: 7px; height: 7px; border-radius: 999px; }
    .legend .sq { display: inline-block; width: 7px; height: 7px; border-radius: 1px; }
    .legend .tri {
      display: inline-block;
      width: 0;
      height: 0;
      border-left: 4px solid transparent;
      border-right: 4px solid transparent;
      border-bottom: 7px solid #009E73;
    }
    .legend .dia { display: inline-block; width: 7px; height: 7px; transform: rotate(45deg); }
    .legend .ring { display: inline-block; width: 9px; height: 9px; border-radius: 999px; border: 1.5px solid #059669; }
    .summary-stack { display: flex; flex-direction: column; gap: 7px; }
    .summary-box {
      border: 1px solid #cbd5e1;
      border-left: 3px solid #0d9488;
      border-radius: 7px;
      padding: 8px 11px;
      background: #f8fafc;
    }
    .summary-box.tech {
      border-left-color: #4f46e5;
    }
    .summary-box h3 {
      margin: 0 0 3px;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #0f766e;
    }
    .summary-box.tech h3 { color: #3730a3; }
    .summary-box p {
      margin: 0;
      font-size: 9.2px;
      line-height: 1.42;
      color: #1e293b;
      overflow-wrap: anywhere;
    }
    .summary-box.tech p {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 8.2px;
      line-height: 1.4;
    }
    .cat-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-bottom: 10px;
    }
    .cat-card {
      border: 1px solid #cbd5e1;
      border-top: 3px solid #4f46e5;
      border-radius: 7px;
      padding: 8px 10px;
      background: #f8fafc;
    }
    .cat-card span {
      display: block;
      font-size: 7.8px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
    }
    .cat-card strong {
      display: block;
      margin: 2px 0;
      font-size: 9.5px;
      color: #0f172a;
      line-height: 1.25;
    }
    .cat-card small {
      display: block;
      font-size: 8px;
      color: #475569;
    }
    table.options-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 8.6px;
      border: 1px solid #cbd5e1;
    }
    table.options-table th {
      background: #f1f5f9;
      color: #334155;
      font-size: 7.8px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 6px;
      text-align: left;
      border-bottom: 1px solid #cbd5e1;
    }
    table.options-table td {
      padding: 5.5px 6px;
      border-bottom: 1px solid #e2e8f0;
      color: #1e293b;
      vertical-align: middle;
    }
    table.options-table tr.top-row td {
      background: #eef2ff;
      font-weight: 600;
    }
    table.options-table .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    table.options-table .center { text-align: center; white-space: nowrap; }
    .cat-pill {
      display: inline-block;
      border: 1px solid #cbd5e1;
      border-radius: 999px;
      padding: 1px 6px;
      font-size: 7.6px;
      font-weight: 600;
      white-space: nowrap;
    }
    .badge {
      display: inline-block;
      border-radius: 999px;
      padding: 1px 6px;
      font-size: 7.5px;
      font-weight: 700;
    }
    .badge.ok { background: #dcfce7; color: #166534; }
    .badge.miss { background: #fee2e2; color: #991b1b; }
    .assumptions-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0 18px;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 4px 12px;
      background: #f8fafc;
    }
    .assumptions-grid table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }
    .assumptions-grid td {
      padding: 6px 2px;
      border-bottom: 1px solid #e2e8f0;
      color: #334155;
    }
    .assumptions-grid tr:last-child td { border-bottom: none; }
    .assumptions-grid td.val {
      text-align: right;
      font-weight: 600;
      color: #0f172a;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
    .note-box {
      margin-top: 12px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 7px 10px;
      font-size: 8.2px;
      line-height: 1.4;
      color: #475569;
      background: #ffffff;
    }
    .empty-box {
      border: 1px dashed #cbd5e1;
      border-radius: 7px;
      padding: 12px;
      text-align: center;
      font-size: 9px;
      color: #64748b;
      background: #f8fafc;
    }
    .page-footer {
      margin-top: auto;
      padding-top: 8px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      font-size: 8px;
      color: #94a3b8;
    }
  </style>
</head>
<body>
  <!-- PAGE 1: Header, KPIs, Scatter Chart & AI Summaries -->
  <section class="sheet">
    <header class="doc-header">
      <h1>${escapeHtml(planDoc.title)}</h1>
      <p class="sub">${escapeHtml(planDoc.subtitle)}</p>
      <div class="meta">
        <span>Prepared for: ${escapeHtml(displayName)} (@${escapeHtml(author.username)})</span>
        <span>Created: ${escapeHtml(createdText)}</span>
        <span>Last updated: ${escapeHtml(updatedText)}</span>
      </div>
    </header>

    <h2 class="first">Baseline Monte Carlo Summary</h2>
    ${kpiHtml}

    <h2>Trade-Off Frontier Graph</h2>
    <div class="chart-frame">
      ${chartHtml}
    </div>

    <h2>AI Plan Overview</h2>
    ${summaryHtml}

    <footer class="page-footer">
      <span>Retirement Plan Explorer</span>
      <span>Page 1 of 2</span>
    </footer>
  </section>

  <!-- PAGE 2: Top What-If Options, Category Winners & Plan Assumptions -->
  <section class="sheet">
    <div class="cont-header">
      <strong>${escapeHtml(planDoc.title)}</strong>
      <span>Scenario Breakdown &amp; Baseline Assumptions · Updated ${escapeHtml(updatedText)}</span>
    </div>

    <h2 class="first">Best Option by Category</h2>
    ${bestByCategoryHtml}

    <h2>Top ${topResults.length || 10} What-If Options</h2>
    ${topTableHtml}

    <h2>Baseline Plan Assumptions</h2>
    <div class="assumptions-grid">
      <table>
        <tr><td>Total Starting Portfolio</td><td class="val">${escapeHtml(formatDollars(totalPortfolio))}</td></tr>
        <tr><td>Starting Cash</td><td class="val">${escapeHtml(formatDollars(plan.initial_cash))}</td></tr>
        <tr><td>Starting Equities</td><td class="val">${escapeHtml(formatDollars(plan.initial_equities))}</td></tr>
        <tr><td>Starting Bonds</td><td class="val">${escapeHtml(formatDollars(plan.initial_bonds))}</td></tr>
        <tr><td>Annual Spending (Year 0)</td><td class="val">${escapeHtml(formatDollars(plan.annual_spending))} (${escapeHtml(formatPercentage(withdrawalRate, 2))})</td></tr>
      </table>
      <table>
        <tr><td>Target Mix (Cash / Eq / Bond)</td><td class="val">${escapeHtml(formatPercentage(plan.target_cash_share, 0))} / ${escapeHtml(formatPercentage(plan.target_equity_share, 0))} / ${escapeHtml(formatPercentage(plan.target_bond_share, 0))}</td></tr>
        <tr><td>Planning Horizon</td><td class="val">${plan.horizon_years} years</td></tr>
        <tr><td>Survival Target Threshold</td><td class="val">${escapeHtml(formatPercentage(plan.success_threshold, 0))}</td></tr>
        <tr><td>Assumed Inflation Rate</td><td class="val">${escapeHtml(formatPercentage(plan.inflation_rate, 2))}</td></tr>
        <tr><td>Expense Ratio / Rebalance Band</td><td class="val">${escapeHtml(formatPercentage(plan.expense_ratio, 2))} / ±${escapeHtml(formatPercentage(plan.rebalance_band, 1))}</td></tr>
      </table>
    </div>

    <div class="note-box">
      <strong>Methodology Note:</strong> Projections reflect ${
        exploration ? `${exploration.num_scenarios.toLocaleString()} simulated market scenarios` : "Monte Carlo sensitivity sweeps"
    } under the stated assumptions and are for planning exploration only, not personalized financial advice.
    </div>

    <footer class="page-footer">
      <span>Retirement Plan Explorer</span>
      <span>Page 2 of 2</span>
    </footer>
  </section>
</body>
</html>`;

    const iframe = window.document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    window.document.body.appendChild(iframe);

    const printDoc = iframe.contentWindow?.document;
    if (!printDoc || !iframe.contentWindow) {
        window.document.body.removeChild(iframe);
        return;
    }

    printDoc.open();
    printDoc.write(html);
    printDoc.close();

    const cleanup = () => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    };

    iframe.contentWindow.addEventListener("afterprint", cleanup, { once: true });
    window.setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        window.setTimeout(cleanup, 60_000);
    }, 150);
}