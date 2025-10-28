
import { NextRequest, NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";
import Papa from "papaparse";

const prisma = new PrismaClient();

// Sanitize table and column names to prevent SQL injection and errors
const sanitizeName = (name: string) => {
    // Remove special characters, spaces, and make it lowercase
    // Example: "Cleaned My File 123.csv" -> "cleaned_my_file_123_csv"
    return name.replace(/[^a-zA-Z0-9_]/g, '_').toLowerCase();
};

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        const fileName = formData.get("fileName") as string || file.name;

        if (!file) {
            return NextResponse.json({ error: "No file provided" }, { status: 400 });
        }

        // 1. Parse CSV data
        const fileContent = await file.text();
        const parsed = Papa.parse(fileContent, { header: true, skipEmptyLines: true });
        const data = parsed.data as Record<string, any>[];

        if (data.length === 0) {
            return NextResponse.json({ error: "CSV file is empty or contains only headers" }, { status: 400 });
        }

        // 2. Define table and column names
        const baseTableName = sanitizeName(fileName.split('.')[0]);
        let tableName = baseTableName;
        let tableExists = true;
        let counter = 1;
        
        // Find a unique table name
        while (tableExists) {
            try {
                 // Use a generic query to check if table exists. This is a workaround as Prisma doesn't have a native "table exists" check.
                await prisma.$queryRawUnsafe(`SELECT 1 FROM "${tableName}" LIMIT 1;`);
                tableName = `${baseTableName}_${counter++}`;
            } catch (e) {
                tableExists = false; // Error means table doesn't exist, which is what we want
            }
        }

        const headers = Object.keys(data[0]);
        const sanitizedColumns = headers.map(sanitizeName);
        
        // 3. Create the table using raw SQL
        // We use raw SQL because Prisma Schema is static and cannot create dynamic tables
        const createTableQuery = `
            CREATE TABLE "${tableName}" (
                "id" SERIAL PRIMARY KEY,
                ${sanitizedColumns.map(col => `"${col}" TEXT`).join(",\n")}
            );
        `;
        
        await prisma.$executeRawUnsafe(createTableQuery);

        // 4. Insert data
        for (const row of data) {
            const values = sanitizedColumns.map(col => row[headers[sanitizedColumns.indexOf(col)]]);
            const insertQuery = `INSERT INTO "${tableName}" (${sanitizedColumns.map(c => `"${c}"`).join(', ')}) VALUES (${values.map(v => `'${String(v).replace(/'/g, "''")}'`).join(', ')});`;
            await prisma.$executeRawUnsafe(insertQuery);
        }

        return NextResponse.json({ message: "Data saved successfully", tableName: tableName }, { status: 200 });

    } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error("Database Save API Error:", err);
        return NextResponse.json({ error: errorMessage }, { status: 500 });
    }
}
