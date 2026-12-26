"use client";

export function PrintButton() {
  return (
    <button type="button" className="btn btn-primary no-print mt-6 w-full" onClick={() => window.print()}>
      Print or save as PDF
    </button>
  );
}
