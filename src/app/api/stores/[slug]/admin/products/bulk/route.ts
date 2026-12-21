import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { adminErrorResponse, requireStaffSession } from "@/lib/admin-auth";
import {
  bulkUpdateProductsStatus,
  importCatalogCsvRows,
} from "@/lib/admin-repository";
import { parseCatalogCsv } from "@/lib/inventory-rules";

export const dynamic = "force-dynamic";

const BulkActionSchema = z.object({
  action: z.enum(["ACTIVATE", "ARCHIVE", "ARCHIVE_IMPORTED"]),
  productIds: z.array(z.string().trim().min(1)).optional(),
});

const CsvImportSchema = z.object({
  csvText: z.string().trim().min(10, "CSV content is empty").max(500000),
});

export async function PATCH(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = BulkActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid bulk action",
        },
        { status: 400 }
      );
    }

    const res = await bulkUpdateProductsStatus(context.params.slug, parsed.data);
    return NextResponse.json({ success: true, ...res });
  } catch (err) {
    return adminErrorResponse(err, "Failed to update products");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: { slug: string } }
) {
  const unauth = requireStaffSession(context.params.slug);
  if (unauth) return unauth;

  try {
    const body = await req.json();
    const parsed = CsvImportSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: parsed.error.issues[0]?.message || "Invalid CSV payload",
        },
        { status: 400 }
      );
    }

    const { rows, errors } = parseCatalogCsv(parsed.data.csvText);
    if (rows.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: errors[0] || "No valid product rows found in CSV",
          errors,
        },
        { status: 400 }
      );
    }

    const summary = await importCatalogCsvRows(context.params.slug, rows);
    return NextResponse.json({
      success: true,
      ...summary,
      skippedRows: errors.length,
      errors: errors.slice(0, 10),
    });
  } catch (err) {
    return adminErrorResponse(err, "Failed to import CSV catalog");
  }
}
