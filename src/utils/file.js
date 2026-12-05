
import { readFile, writeFile } from "node:fs/promises";

// Reusable function to read JSON files
export async function readJsonFile(filePath) {
    const file = await readFile(filePath, "utf8");

    return JSON.parse(file);
}

export async function writeJsonFile(filePath, data) {
    const jsonData = JSON.stringify(data, null, 2);

    await writeFile(filePath, jsonData, "utf8");
}
