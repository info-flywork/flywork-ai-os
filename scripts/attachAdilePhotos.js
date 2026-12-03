import { randomBytes } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "../src/generated/prisma/client";
import { createMysqlAdapter } from "../src/server/mysql";
import { buildPhotoReview, photoNameKey } from "../src/server/meals/photoMatch";

const require = createRequire(import.meta.url);
const catalog = require("../src/server/meals/adilePhotoCatalog.json");

loadEnvConfig(process.cwd());

const TYPES = {
  jpg: { mime: "image/jpeg", matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  png: { mime: "image/png", matches: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  webp: {
    mime: "image/webp",
    matches: (b) => b.subarray(0, 4).toString("utf8") === "RIFF" && b.subarray(8, 12).toString("utf8") === "WEBP",
  },
};

function inspect(bytes) {
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) {
    throw new Error("Geçersiz fotoğraf boyutu.");
  }
  const detected = Object.values(TYPES).find((type) => type.matches(bytes));
  if (!detected) {
    throw new Error("JPEG/PNG/WEBP değil.");
  }
  return { bytes, contentType: detected.mime };
}

async function storePhoto(db, storageKey, bytes) {
  const body = Buffer.from(bytes);
  await db.mealPhotoBlob.upsert({
    where: { storageKey },
    create: { storageKey, bytes: body },
    update: { bytes: body },
  });
  const root = path.resolve(process.cwd(), "storage", "meal-photos");
  const target = path.resolve(root, storageKey);
  await mkdir(root, { recursive: true });
  await writeFile(target, body);
}

async function dropPhoto(db, storageKey) {
  if (!storageKey || !/^[a-f0-9]{32}$/.test(storageKey)) {
    return;
  }
  await db.mealPhotoBlob.deleteMany({ where: { storageKey } });
  await rm(path.resolve(process.cwd(), "storage", "meal-photos", storageKey), { force: true });
}

const prisma = new PrismaClient({ adapter: createMysqlAdapter() });
const rows = buildPhotoReview(catalog.dishes, catalog.products);
const byKey = new Map(rows.map((row) => [row.dishKey, row]));
const dishes = await prisma.mealDish.findMany({
  where: { active: true },
  select: { id: true, name: true, photoKey: true, slot: true },
});

let attached = 0;
let skipped = 0;
let failed = 0;

for (const dish of dishes) {
  if (dish.slot === "SIDE" && ["Salata", "Cacık", "PİLAV"].includes(dish.name)) {
    skipped += 1;
    continue;
  }
  const row = byKey.get(photoNameKey(dish.name));
  const candidate = row?.candidates?.[0];
  if (!candidate?.imageUrl) {
    skipped += 1;
    console.log(`SKIP ${dish.name}`);
    continue;
  }
  try {
    const response = await fetch(candidate.imageUrl, {
      headers: { "user-agent": "flywork-ai-os-local-photo-sync/1.0" },
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    const checked = inspect(bytes);
    const photoKey = randomBytes(16).toString("hex");
    await storePhoto(prisma, photoKey, checked.bytes);
    await prisma.mealDish.update({
      where: { id: dish.id },
      data: { photoKey, photoType: checked.contentType },
    });
    if (dish.photoKey && dish.photoKey !== photoKey) {
      await dropPhoto(prisma, dish.photoKey);
    }
    attached += 1;
    console.log(`OK ${dish.name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${dish.name}: ${error instanceof Error ? error.message : error}`);
  }
}

console.log(`Tamam: ${attached} bağlandı, ${skipped} atlandı, ${failed} hata.`);
await prisma.$disconnect();
