import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "../src/generated/prisma/client";
import { parseAdileRows, choiceSlug } from "../src/server/meals/adileList";
import { createMysqlAdapter } from "../src/server/mysql";

loadEnvConfig(process.cwd());

function fold(value) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleUpperCase("tr-TR")
    .replaceAll("İ", "I")
    .replaceAll("I", "I")
    .replaceAll("ı", "I")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

function mergeChoiceKeys(current, next) {
  const parts = new Set(
    [...String(current ?? "").split("|"), ...String(next ?? "").split("|")]
      .map((part) => part.trim())
      .filter(Boolean),
  );
  return [...parts].join("|") || null;
}

function aggregateDishes(dishes) {
  const byKey = new Map();
  for (const dish of dishes) {
    const key = `${fold(dish.name)}|${dish.slot}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, {
        name: dish.name,
        category: dish.category,
        slot: dish.slot,
        price: dish.price ?? 0,
        choiceKey: dish.choiceKey ?? null,
      });
      continue;
    }
    existing.price = Math.max(Number(existing.price) || 0, Number(dish.price) || 0);
    existing.choiceKey = mergeChoiceKeys(existing.choiceKey, dish.choiceKey);
    if (dish.slot === "SOUP") {
      existing.category = "Çorbalar";
    }
  }
  return [...byKey.values()];
}

const rowsPath = process.argv[2];
if (!rowsPath) {
  console.error("Kullanım: jiti scripts/syncAdileMenuFromExcel.js /tmp/adile-rows.json");
  process.exit(1);
}

const excelRows = JSON.parse(readFileSync(rowsPath, "utf8")).map((cells) => ({ cells }));
const parsed = parseAdileRows(excelRows);
const dishes = aggregateDishes(parsed.dishes);

console.log(`Parse: ${parsed.dishes.length} satır → ${dishes.length} benzersiz yemek`);
if (parsed.unpriced.length) {
  console.log(`Fiyatsız atlanan: ${parsed.unpriced.join(", ")}`);
}

const categoryOrder = [
  "Sebzeli Yemekler",
  "Tavuklu Yemekler",
  "Etli Yemekler",
  "Mantılar",
  "Etli Sebzeli Yemekler",
  "Sebzeli Ürünler",
  "Makarnalar",
  "Pilav Üstü",
  "Yan Ürünler",
  "Pilavlar",
  "Tatlılar",
  "Çorbalar",
];

const prisma = new PrismaClient({ adapter: createMysqlAdapter() });

try {
  const existingCategories = await prisma.mealCategory.findMany();
  const categoryByFold = new Map(existingCategories.map((row) => [fold(row.name), row]));
  const neededCategories = [...new Set(dishes.map((dish) => dish.category))];
  for (const name of neededCategories) {
    if (categoryByFold.has(fold(name))) {
      continue;
    }
    const sortOrder = categoryOrder.findIndex((item) => fold(item) === fold(name));
    const created = await prisma.mealCategory.create({
      data: {
        id: `cat-${choiceSlug(name) || "diger"}`,
        name,
        sortOrder: sortOrder >= 0 ? sortOrder + 1 : 100,
        active: true,
      },
    });
    categoryByFold.set(fold(name), created);
    console.log(`Kategori: ${name}`);
  }

  const existingDishes = await prisma.mealDish.findMany({ include: { category: true } });
  const dishByFoldSlot = new Map(existingDishes.map((row) => [`${fold(row.name)}|${row.slot}`, row]));

  // Rename map for known title changes in this menu revision.
  const renames = new Map([
    [`${fold("KIYMALI YEŞİL MERCİMEK")}|MAIN`, fold("YEŞİL MERCİMEK")],
    [`${fold("KÖRİ SOSLU TAVUK VE PENNE MAKARNA (+19,90)")}|MAIN`, fold("KÖRİ SOSLU TAVUK VE BASMATİ PİRİNÇ PİLAVI")],
    [`${fold("KÖRİ SOSLU TAVUK VE PENNE MAKARNA")}|MAIN`, fold("KÖRİ SOSLU TAVUK VE BASMATİ PİRİNÇ PİLAVI")],
    [`${fold("IZGARA TAVUK VE SEBZE SOTE")}|MAIN`, null],
    [`${fold("DUBLE IZGARA TAVUK VE SEBZE SOTE")}|MAIN`, null],
  ]);

  for (const [fromKey, toFold] of renames) {
    const current = dishByFoldSlot.get(fromKey);
    if (!current) {
      continue;
    }
    if (!toFold) {
      if (current.active) {
        await prisma.mealDish.update({ where: { id: current.id }, data: { active: false } });
        console.log(`Pasif: ${current.name}`);
      }
      continue;
    }
    const targetKey = `${toFold}|${current.slot}`;
    if (dishByFoldSlot.has(targetKey)) {
      if (current.active) {
        await prisma.mealDish.update({ where: { id: current.id }, data: { active: false } });
        console.log(`Pasif (hedef var): ${current.name}`);
      }
      continue;
    }
    const nextName = dishes.find((dish) => fold(dish.name) === toFold && dish.slot === current.slot)?.name;
    if (!nextName) {
      continue;
    }
    const updated = await prisma.mealDish.update({
      where: { id: current.id },
      data: { name: nextName },
    });
    dishByFoldSlot.delete(fromKey);
    dishByFoldSlot.set(targetKey, { ...current, name: updated.name });
    console.log(`Yeniden adlandırıldı: ${current.name} → ${nextName}`);
  }

  let created = 0;
  let updated = 0;
  const seen = new Set();

  for (const dish of dishes) {
    const key = `${fold(dish.name)}|${dish.slot}`;
    seen.add(key);
    const category = categoryByFold.get(fold(dish.category));
    if (!category) {
      throw new Error(`Kategori yok: ${dish.category}`);
    }
    const current = dishByFoldSlot.get(key);
    const price = Number(dish.price) || 0;
    const nextChoice = dish.choiceKey ?? null;
    if (!current) {
      await prisma.mealDish.create({
        data: {
          name: dish.name,
          categoryId: category.id,
          slot: dish.slot,
          active: true,
          price,
          choiceKey: nextChoice,
        },
      });
      created += 1;
      continue;
    }
    const samePrice = Number(current.price ?? 0) === price;
    const sameCategory = current.categoryId === category.id;
    const sameChoice = (current.choiceKey ?? "") === (nextChoice ?? "");
    const sameActive = current.active === true;
    const sameName = current.name === dish.name;
    if (samePrice && sameCategory && sameChoice && sameActive && sameName) {
      continue;
    }
    await prisma.mealDish.update({
      where: { id: current.id },
      data: {
        name: dish.name,
        categoryId: category.id,
        active: true,
        price,
        choiceKey: nextChoice,
      },
    });
    updated += 1;
    if (!samePrice) {
      console.log(`Fiyat: ${dish.name} ${current.price ?? "—"} → ${price}`);
    } else {
      console.log(`Güncellendi: ${dish.name}`);
    }
  }

  let deactivated = 0;
  for (const [key, current] of dishByFoldSlot) {
    if (seen.has(key) || !current.active) {
      continue;
    }
    // Keep unpriced extras that Excel omitted but still exist as sides/desserts without prices.
    if (parsed.unpriced.some((name) => fold(name) === fold(current.name))) {
      continue;
    }
    await prisma.mealDish.update({ where: { id: current.id }, data: { active: false } });
    deactivated += 1;
    console.log(`Pasif: ${current.name}`);
  }

  // Refresh photo catalog dish names (mains + soups + sides that match previous structure).
  const catalogPath = path.join(process.cwd(), "src/server/meals/adilePhotoCatalog.json");
  const catalog = JSON.parse(readFileSync(catalogPath, "utf8"));
  const photoDishes = [];
  const pushUnique = (name) => {
    if (!photoDishes.some((item) => fold(item) === fold(name))) {
      photoDishes.push(name);
    }
  };
  for (const dish of dishes) {
    if (dish.slot === "MAIN" || dish.slot === "DESSERT") {
      pushUnique(dish.name);
    }
  }
  for (const dish of dishes) {
    if (dish.slot === "SOUP") {
      pushUnique(dish.name);
    }
  }
  for (const dish of dishes) {
    if (dish.slot === "SIDE" && !["Salata", "Cacık"].includes(dish.name)) {
      pushUnique(dish.name);
    }
  }
  // Keep Excel rows that had no price (still on the list) in both DB and photo catalog.
  for (const name of parsed.unpriced) {
    pushUnique(name);
    const key = `${fold(name)}|MAIN`;
    const dessert = /tatli|helva|kazandibi|revani|sutlac|asure|brownie|pasta|kompost|bomba|kek|kadayif|muhallebi/i.test(
      fold(name),
    );
    const slot = dessert || fold(name).includes("KABAK TATLISI") ? "DESSERT" : "MAIN";
    const categoryName = slot === "DESSERT" ? "Tatlılar" : "Yan Ürünler";
    const category = categoryByFold.get(fold(categoryName));
    const current = dishByFoldSlot.get(`${fold(name)}|${slot}`) || dishByFoldSlot.get(key);
    if (!current && category) {
      await prisma.mealDish.create({
        data: {
          name,
          categoryId: category.id,
          slot,
          active: true,
          price: null,
          choiceKey: null,
        },
      });
      created += 1;
      console.log(`Fiyatsız eklendi: ${name}`);
    }
  }
  catalog.dishes = photoDishes;
  writeFileSync(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);

  console.log(
    `Tamam: +${created} yeni, ${updated} güncellendi, ${deactivated} pasif. Foto katalog: ${photoDishes.length} kalem.`,
  );
} finally {
  await prisma.$disconnect();
}
