"use client";

import { useEffect, useRef, useState } from "react";
import {
    clampUnit,
    hexToHueSaturationBrightness,
    hueSaturationBrightnessToHex,
    isValidHexColor,
    type HueSaturationBrightness,
} from "@/lib/colorConversion";

interface ColorPickerControlProps {
    label: string;
    description: string;
    hexColor: string;
    isDarkMode: boolean;
    onHexColorChange: (nextHexColor: string) => void;
}

export function ColorPickerControl({
                                       label,
                                       description,
                                       hexColor,
                                       isDarkMode,
                                       onHexColorChange,
                                   }: ColorPickerControlProps) {
    const [coords, setCoords] = useState<HueSaturationBrightness>(() =>
        hexToHueSaturationBrightness(hexColor),
    );
    const [hexInput, setHexInput] = useState(hexColor.toUpperCase());
    const [isDragging, setIsDragging] = useState(false);
    const surfaceRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const normalized = hexColor.toUpperCase();
        setHexInput(normalized);
        if (isValidHexColor(normalized)) {
            setCoords((prev) =>
                hueSaturationBrightnessToHex(prev).toUpperCase() === normalized
                    ? prev
                    : hexToHueSaturationBrightness(normalized),
            );
        }
    }, [hexColor]);

    function updateFromPointer(clientX: number, clientY: number) {
        const rect = surfaceRef.current?.getBoundingClientRect();
        if (!rect) return;
        const nextCoords = {
            ...coords,
            saturation: clampUnit((clientX - rect.left) / rect.width),
            brightness: clampUnit(1 - (clientY - rect.top) / rect.height),
        };
        setCoords(nextCoords);
        const nextHex = hueSaturationBrightnessToHex(nextCoords);
        setHexInput(nextHex);
        onHexColorChange(nextHex);
    }

    return (
        <div
            className={`rounded-xl border p-3.5 ${
                isDarkMode ? "border-slate-700/80 bg-slate-800/60" : "border-slate-200 bg-slate-50/80"
            }`}
        >
            <div className="mb-2.5 flex items-center justify-between gap-2">
                <div>
                    <div className={`text-xs font-semibold ${isDarkMode ? "text-slate-100" : "text-slate-900"}`}>{label}</div>
                    <div className={`text-[11px] ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>{description}</div>
                </div>
                <div className="flex items-center gap-2">
                    <span className="h-6 w-6 rounded-md border border-black/15" style={{ backgroundColor: hexColor }} />
                    <input
                        type="text"
                        aria-label={`${label} hex color code`}
                        value={hexInput}
                        maxLength={7}
                        onChange={(event) => {
                            const formatted = (event.target.value.startsWith("#") ? event.target.value : `#${event.target.value}`).toUpperCase();
                            setHexInput(formatted);
                            if (isValidHexColor(formatted)) {
                                setCoords(hexToHueSaturationBrightness(formatted));
                                onHexColorChange(formatted);
                            }
                        }}
                        onBlur={() => {
                            if (!isValidHexColor(hexInput)) setHexInput(hexColor.toUpperCase());
                        }}
                        className={`w-20 rounded-md border px-2 py-1 font-mono text-xs font-semibold uppercase focus:outline-none ${
                            isDarkMode ? "border-slate-600 bg-slate-900 text-slate-100" : "border-slate-300 bg-white text-slate-900"
                        }`}
                    />
                </div>
            </div>

            <div
                ref={surfaceRef}
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    setIsDragging(true);
                    updateFromPointer(event.clientX, event.clientY);
                }}
                onPointerMove={(event) => {
                    if (isDragging) updateFromPointer(event.clientX, event.clientY);
                }}
                onPointerUp={(event) => {
                    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                        event.currentTarget.releasePointerCapture(event.pointerId);
                    }
                    setIsDragging(false);
                }}
                className="relative h-28 w-full cursor-crosshair touch-none overflow-hidden rounded-lg border border-black/15"
                style={{
                    backgroundColor: `hsl(${Math.round(coords.hue)}, 100%, 50%)`,
                    backgroundImage:
                        "linear-gradient(to top, #000000, transparent), linear-gradient(to right, #ffffff, transparent)",
                }}
            >
                <div
                    className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(15,23,42,0.85)]"
                    style={{
                        left: `${coords.saturation * 100}%`,
                        top: `${(1 - coords.brightness) * 100}%`,
                        backgroundColor: hexColor,
                    }}
                />
            </div>

            <div className="mt-2.5 flex items-center gap-2.5">
                <span className={`text-[10px] font-medium ${isDarkMode ? "text-slate-400" : "text-slate-500"}`}>Hue</span>
                <input
                    type="range"
                    aria-label={`${label} hue slider`}
                    min={0}
                    max={360}
                    step={1}
                    value={Math.round(coords.hue)}
                    onChange={(event) => {
                        const nextCoords = { ...coords, hue: Number(event.target.value) };
                        setCoords(nextCoords);
                        const nextHex = hueSaturationBrightnessToHex(nextCoords);
                        setHexInput(nextHex);
                        onHexColorChange(nextHex);
                    }}
                    className="hue-slider h-3 w-full cursor-pointer appearance-none rounded-full"
                    style={{ background: "linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)" }}
                />
            </div>
        </div>
    );
}