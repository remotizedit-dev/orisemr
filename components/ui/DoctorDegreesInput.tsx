"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";

interface DoctorDegreesInputProps {
  value: string;
  onChange: (nextValue: string) => void;
  /** Optional form field name to emit a hidden input for native FormData submissions */
  name?: string;
  firstLinePlaceholder?: string;
  inputClassName?: string;
}

const LINE_PLACEHOLDERS = [
  "Line 1: e.g. MBBS (DMC), BCS (Health) / BDS, PGT",
  "Line 2: e.g. FCPS, MD, MS or Fellowship",
  "Line 3: e.g. Special Training / Certification",
  "Line 4: e.g. Consultant / Academic Designation",
];

function toEditableLines(val: string): string[] {
  if (!val) return [""];
  const split = val.split(/\r?\n/);
  return split.length > 0 ? split : [""];
}

export function DoctorDegreesInput({
  value,
  onChange,
  name,
  firstLinePlaceholder,
  inputClassName = "px-3 py-2 rounded-xl border border-[#E4E4E7] bg-white text-xs focus:outline-none focus:border-[#2A5CAA]",
}: DoctorDegreesInputProps) {
  const [lines, setLines] = useState<string[]>(() => toEditableLines(value));
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const pendingFocusIndex = useRef<number | null>(null);

  // Sync internal lines if parent resets or switches specialty defaults externally
  useEffect(() => {
    const currentSerialized = lines.join("\n");
    if (value !== currentSerialized) {
      setLines(toEditableLines(value));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (pendingFocusIndex.current !== null) {
      const idx = pendingFocusIndex.current;
      pendingFocusIndex.current = null;
      inputRefs.current[idx]?.focus();
    }
  }, [lines]);

  const commitLines = (nextLines: string[]) => {
    const safeLines = nextLines.length > 0 ? nextLines : [""];
    setLines(safeLines);
    onChange(safeLines.join("\n"));
  };

  const handleLineChange = (index: number, rawText: string) => {
    // If user pastes multi-line text into one box, split into separate rows automatically
    if (rawText.includes("\n") || rawText.includes("\r")) {
      const pastedLines = rawText
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l, i, arr) => l.length > 0 || arr.length === 1);
      const next = [
        ...lines.slice(0, index),
        ...(pastedLines.length > 0 ? pastedLines : [""]),
        ...lines.slice(index + 1),
      ];
      pendingFocusIndex.current = index + Math.max(0, pastedLines.length - 1);
      commitLines(next);
      return;
    }

    const next = lines.map((line, i) => (i === index ? rawText : line));
    commitLines(next);
  };

  const handleAddLine = (afterIndex?: number) => {
    const insertAt =
      typeof afterIndex === "number" ? afterIndex + 1 : lines.length;
    const next = [
      ...lines.slice(0, insertAt),
      "",
      ...lines.slice(insertAt),
    ];
    pendingFocusIndex.current = insertAt;
    commitLines(next);
  };

  const handleRemoveLine = (index: number) => {
    if (lines.length <= 1) {
      commitLines([""]);
      return;
    }
    const next = lines.filter((_, i) => i !== index);
    commitLines(next);
  };

  const cleanSerializedValue = lines
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");

  return (
    <div className="space-y-2">
      {name && (
        <input type="hidden" name={name} value={cleanSerializedValue} />
      )}

      <div className="space-y-1.5">
        {lines.map((line, idx) => {
          const placeholder =
            idx === 0 && firstLinePlaceholder
              ? `Line 1: e.g. ${firstLinePlaceholder}`
              : LINE_PLACEHOLDERS[idx] || `Qualification Line ${idx + 1}`;

          return (
            <div key={idx} className="flex items-center gap-1.5">
              <span className="text-[10px] font-mono font-bold text-[#6B7280] bg-[#F4F4F5] border border-[#E4E4E7] rounded-md px-1.5 py-1 shrink-0 select-none">
                L{idx + 1}
              </span>
              <input
                ref={(el) => {
                  inputRefs.current[idx] = el;
                }}
                type="text"
                value={line}
                onChange={(e) => handleLineChange(idx, e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddLine(idx);
                  } else if (
                    e.key === "Backspace" &&
                    line === "" &&
                    lines.length > 1
                  ) {
                    e.preventDefault();
                    const prevIdx = Math.max(0, idx - 1);
                    pendingFocusIndex.current = prevIdx;
                    handleRemoveLine(idx);
                  }
                }}
                placeholder={placeholder}
                className={`flex-1 min-w-0 ${inputClassName}`}
              />
              {lines.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveLine(idx)}
                  className="p-1.5 rounded-lg text-[#9CA3AF] hover:text-[#DC2626] hover:bg-red-50 transition cursor-pointer shrink-0"
                  title="Remove line"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => handleAddLine()}
          className="text-[11px] font-bold text-[#2A5CAA] hover:text-[#1E4282] bg-[#EBF2FC] hover:bg-[#dbe8fb] px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition cursor-pointer"
        >
          <Plus className="w-3 h-3 stroke-[2.5]" />
          <span>Add Qualification Line</span>
        </button>
        <span className="text-[10px] text-[#6B7280]">
          Each line prints separately on Rx header
        </span>
      </div>
    </div>
  );
}
