import { describe, expect, it } from "vitest";
import {
  normalizeDoctorDegreesText,
  parseDoctorDegreesLines,
} from "@/lib/doctor-degrees";

describe("Multi-line Doctor Degrees & Qualifications", () => {
  it("parses single-line and multi-line degrees into clean non-empty lines", () => {
    expect(parseDoctorDegreesLines("MBBS, FCPS")).toEqual(["MBBS, FCPS"]);
    expect(
      parseDoctorDegreesLines(
        "  BDS (DU), PGT  \r\n\n  Fellow in Implantology \n Consultant, DDCH  "
      )
    ).toEqual([
      "BDS (DU), PGT",
      "Fellow in Implantology",
      "Consultant, DDCH",
    ]);
    expect(parseDoctorDegreesLines("   \n  ")).toEqual([]);
    expect(parseDoctorDegreesLines(null)).toEqual([]);
  });

  it("normalizes multi-line degrees for database storage", () => {
    expect(
      normalizeDoctorDegreesText(
        "MBBS (DMC), BCS (Health)\r\n\nFCPS (Medicine), MD (Cardiology)  "
      )
    ).toBe("MBBS (DMC), BCS (Health)\nFCPS (Medicine), MD (Cardiology)");
    expect(normalizeDoctorDegreesText("   ")).toBeNull();
  });
});
