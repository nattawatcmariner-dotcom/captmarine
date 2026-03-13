import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";

function toRows(raw: unknown) {
  if (!Array.isArray(raw)) {
    return [] as Array<Record<string, string>>;
  }

  return raw.map((item, index) => {
    const cast = item as Record<string, string>;
    return {
      no: String(index + 1),
      certificate: cast.certificate ?? "",
      issueDate: cast.issueDate ?? "",
      expiryDate: cast.expiryDate ?? "",
      annual: cast.annual ?? "",
      intermediate: cast.intermediate ?? "",
      observation: cast.observation ?? "",
    };
  });
}

export async function POST(req: NextRequest) {
  const { rows, type } = (await req.json()) as {
    rows: unknown;
    type: "csv" | "xlsx";
  };

  const formatted = toRows(rows);

  if (type === "csv") {
    const worksheet = XLSX.utils.json_to_sheet(formatted);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="certificate-report.csv"',
      },
    });
  }

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(formatted);
  XLSX.utils.book_append_sheet(workbook, worksheet, "Certificates");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="certificate-report.xlsx"',
    },
  });
}
