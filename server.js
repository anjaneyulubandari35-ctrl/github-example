// server.js
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const compression = require("compression");
const mongoose = require("mongoose");

const app = express();
const PORT = process.env.PORT || 4000;

// Middleware
app.use(helmet());
app.use(compression());
app.use(express.json({ limit: "2mb" }));
app.use(morgan("combined"));
app.use(cors({
    origin: ["http://localhost:3000", "http://127.0.0.1:5500", "http://localhost:5500"],
    credentials: true,
}));

// MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/floorplanDB")
    .then(() => console.log("✅ MongoDB Connected"))
    .catch(err => console.error("❌ MongoDB Error:", err));

// Lead Schema
const leadSchema = new mongoose.Schema({
    planId: String,
    planName: String,
    width: Number,
    length: Number,
    units: String,
    area: Number,
    estimatedCost: Number,
    estimatedTime: String,
    quality: String,
    name: String,
    phone: String,
    email: String,
    location: String,
    requirements: String,
    submittedAt: { type: Date, default: Date.now }
});
const Lead = mongoose.model("Lead", leadSchema);

// ============== UTILS ==============
function clamp(n, min, max) {
    return Math.max(min, Math.min(max, n));
}

function validateDimensions({ width, length, units }) {
    const minW = units === "m" ? 4 : 13;
    const minL = units === "m" ? 6 : 20;
    const maxW = units === "m" ? 30 : 100;
    const maxL = units === "m" ? 40 : 130;

    if (!Number.isFinite(width) || !Number.isFinite(length)) {
        throw new Error("Width and length must be valid numbers");
    }
    if (width < minW || length < minL || width > maxW || length > maxL) {
        throw new Error(`Dimensions must be ${minW}-${maxW} ${units} width, ${minL}-${maxL} ${units} length`);
    }
    return { width: clamp(width, minW, maxW), length: clamp(length, minL, maxL) };
}

function generatePlans({ width, length, units }) {
    const minW = units === "m" ? 6 : 20;
    const minL = units === "m" ? 8 : 26;
    const w = clamp(width, minW, width);
    const l = clamp(length, minL, length);

    const planA = {
        id: "planA",
        name: "Compact 1BHK",
        rooms: [
            { name: "Living", x: 0, y: 0, w: w * 0.6, h: l * 0.42 },
            { name: "Kitchen", x: w * 0.6, y: 0, w: w * 0.4, h: l * 0.42 },
            { name: "Bedroom", x: 0, y: l * 0.42, w: w * 0.7, h: l * 0.58 },
            { name: "Bath", x: w * 0.7, y: l * 0.42, w: w * 0.3, h: l * 0.25 },
            { name: "Utility", x: w * 0.7, y: l * 0.67, w: w * 0.3, h: l * 0.33 },
        ]
    };

    const planB = {
        id: "planB",
        name: "Simple 2BHK",
        rooms: [
            { name: "Living", x: 0, y: 0, w: w, h: l * 0.33 },
            { name: "Bedroom 1", x: 0, y: l * 0.33, w: w * 0.55, h: l * 0.34 },
            { name: "Bedroom 2", x: w * 0.55, y: l * 0.33, w: w * 0.45, h: l * 0.34 },
            { name: "Kitchen", x: 0, y: l * 0.67, w: w * 0.62, h: l * 0.33 },
            { name: "Bath", x: w * 0.62, y: l * 0.67, w: w * 0.38, h: l * 0.33 },
        ]
    };

    const planC = {
        id: "planC",
        name: "Modern Studio",
        rooms: [
            { name: "Main Space", x: 0, y: 0, w: w, h: l * 0.75 },
            { name: "Bath", x: 0, y: l * 0.75, w: w * 0.35, h: l * 0.25 },
            { name: "Kitchenette", x: w * 0.35, y: l * 0.75, w: w * 0.65, h: l * 0.25 },
        ]
    };

    const area = w * l;
    const bigEnoughFor2BHK = units === "m" ? area >= 60 : area >= 650;
    return bigEnoughFor2BHK ? [planA, planB, planC] : [planA, planC];
}

function escapeXml(str) {
    return String(str)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&apos;");
}

function roomsToBlueprintSvg({ width, length, units, plan }) {
    const pxW = 1000;
    const pxH = 800;

    // Uniform scaling preserves real aspect ratio.
    const scale = Math.min(pxW / width, pxH / length);
    const planW = width * scale;
    const planH = length * scale;
    const offsetX = Math.round((pxW - planW) / 2);
    const offsetY = Math.round((pxH - planH) / 2);

    const roomColors = ["#dbeafe", "#fef3c7", "#d1fae5", "#f0abfc", "#fef08a"];

    const rects = (plan.rooms || []).map((r, i) => {
        const roomW = r.w ?? r.width ?? 0;
        const roomH = r.h ?? r.length ?? 0;
        const x = Math.round(offsetX + (r.x ?? 0) * scale);
        const y = Math.round(offsetY + (r.y ?? 0) * scale);
        const w = Math.round(roomW * scale);
        const h = Math.round(roomH * scale);
        const cx = x + w / 2;
        const cy = y + h / 2;
        const dimText = `${roomW.toFixed(1)}×${roomH.toFixed(1)} ${units}`;

        if (w <= 0 || h <= 0) return "";

        return `
  <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${roomColors[i % roomColors.length]}" stroke="#e2e8f0" stroke-width="3" rx="8" ry="8"/>
  <text x="${cx}" y="${cy - 8}" font-size="18" text-anchor="middle" fill="#111827" font-weight="600">${escapeXml(r.name)}</text>
  <text x="${cx}" y="${cy + 12}" font-size="14" text-anchor="middle" fill="#64748b">${escapeXml(dimText)}</text>`;
    }).join("\n");

    const totalArea = (width * length).toFixed(0);
    const unitLabel = units === "m" ? "sqm" : "sqft";

    const legendHeight = Math.max(200, (plan.rooms?.length || 0) * 40 + 60);
    const legendItems = (plan.rooms || []).map((room, i) => {
        const y = 80 + i * 35;
        return `
    <g transform="translate(${pxW - 240}, ${y})">
      <rect width="20" height="20" fill="${roomColors[i % roomColors.length]}" rx="4" ry="4"/>
      <text x="32" y="16" font-size="14" fill="#475569">${escapeXml(room.name)}</text>
    </g>`;
    }).join("\n");

    // Floor dimension markers
    const dimLineY = offsetY + planH + 30;
    const dimLineX = offsetX + planW + 30;
    const floorWText = `${width.toFixed(1)} ${units}`;
    const floorLText = `${length.toFixed(1)} ${units}`;

    const dimMarkup = `
  <line x1="${offsetX}" y1="${offsetY + planH}" x2="${offsetX + planW}" y2="${offsetY + planH}" stroke="#334155" stroke-width="2" marker-end="url(#arrow)" marker-start="url(#arrow)"/>
  <text x="${offsetX + planW / 2}" y="${dimLineY}" font-size="16" text-anchor="middle" fill="#1e293b">${escapeXml(floorWText)}</text>
  <line x1="${offsetX + planW}" y1="${offsetY}" x2="${offsetX + planW}" y2="${offsetY + planH}" stroke="#334155" stroke-width="2" marker-end="url(#arrow)" marker-start="url(#arrow)"/>
  <text x="${dimLineX}" y="${offsetY + planH / 2}" font-size="16" text-anchor="middle" transform="rotate(90 ${dimLineX} ${offsetY + planH / 2})" fill="#1e293b">${escapeXml(floorLText)}</text>`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${pxH}" viewBox="0 0 ${pxW} ${pxH}">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 0 L 10 5 L 0 10 z" fill="#334155" />
    </marker>
  </defs>
  <rect x="0" y="0" width="${pxW}" height="${pxH}" fill="#f8fafc" rx="16" ry="16"/>
  <rect x="8" y="8" width="${pxW - 16}" height="${pxH - 16}" fill="none" stroke="#3b82f6" stroke-width="6" rx="12" ry="12"/>
  <rect x="20" y="20" width="${pxW - 40}" height="60" fill="#3b82f6" rx="8" ry="8"/>
  <text x="50" y="52" font-size="22" fill="white" font-weight="700">🏠 ${escapeXml(plan.name)}</text>
  <text x="50" y="78" font-size="18" fill="white">${width.toFixed(1)}×${length.toFixed(1)} ${units} | ${totalArea} ${unitLabel}</text>
${rects}
  <rect x="${pxW - 260}" y="30" width="240" height="${legendHeight}" fill="rgba(255,255,255,0.92)" rx="12" ry="12" stroke="#e2e8f0" stroke-width="2"/>
  <text x="${pxW - 250}" y="60" font-size="16" fill="#1e293b" font-weight="600">📐 Room Legend</text>
${legendItems}
</svg>`;
}

// ============== ROUTES ==============

// Health
app.get("/api/health", (req, res) => res.json({ ok: true, version: "2.3" }));

// Generate Plans
app.post("/api/plans/generate", (req, res) => {
    try {
        const { width, length, units = "ft" } = req.body;
        const dimensions = validateDimensions({ width: Number(width), length: Number(length), units });
        const plans = generatePlans({ ...dimensions, units });

        res.json({ success: true, plans, totalArea: (dimensions.width * dimensions.length).toFixed(0) });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// Blueprint SVG
app.post("/api/blueprint", (req, res) => {
    try {
        const { width, length, units = "ft", plan } = req.body;
        const dimensions = validateDimensions({ width: Number(width), length: Number(length), units });
        const svg = roomsToBlueprintSvg({ ...dimensions, units, plan });

        res.setHeader("Content-Type", "image/svg+xml");
        res.send(svg);
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// Predict Image (sketch-style interior preview)
app.post("/api/predict-image", (req, res) => {
    try {
        const { width, length, units = "ft", plan } = req.body;
        validateDimensions({ width: Number(width), length: Number(length), units });
        const theme = plan?.name ? encodeURIComponent(`Sketch+Interior+for+${plan.name.replace(/\s+/g, '+')}`) : "Sketch+Interior";
        const imageUrl = `https://via.placeholder.com/760x1000/ebf5ff/1e293b.png?text=${theme}`;
        res.json({ success: true, imageUrl });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// NEW: Construction Estimate
app.post("/api/estimate", (req, res) => {
    try {
        let { area, units, quality = "Standard" } = req.body;
        area = Number(area);
        if (!area || area < 200) throw new Error("Valid area required");

        const baseRate = units === "m" ? 21500 : 2200; // 2026 Hyderabad rates
        const multipliers = { Basic: 0.85, Standard: 1.0, Premium: 1.35 };
        const multiplier = multipliers[quality] || 1.0;
        const costPerUnit = Math.round(baseRate * multiplier);
        const totalCost = Math.round(area * costPerUnit);

        let months = area > 1800 ? 18 : area > 1200 ? 14 : 10;
        if (quality === "Premium") months += 3;
        if (quality === "Basic") months -= 2;

        res.json({
            success: true,
            area: Math.round(area),
            quality,
            costPerSqft: costPerUnit,
            totalCost,
            formattedCost: `₹${(totalCost / 100000).toFixed(1)} Lakh`,
            estimatedTime: `${months}-${months + 4} months`
        });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// NEW: Save Lead
app.post("/api/leads", async (req, res) => {
    try {
        const lead = new Lead(req.body);
        await lead.save();
        res.json({ success: true, message: "Thank you! Our team will contact you soon." });
    } catch (e) {
        res.status(500).json({ error: "Failed to save lead" });
    }
});

app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});