"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" className="btn-primary" onClick={() => window.print()}>
      <Printer className="size-4" aria-hidden="true" />
      Print or save as PDF
    </button>
  );
}
