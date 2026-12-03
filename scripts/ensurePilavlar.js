import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@/generated/prisma/client";
import { createMysqlAdapter } from "@/server/mysql";
import { choiceSlug } from "@/server/meals/adileList";

loadEnvConfig(process.cwd());

const PILAVLAR = [
  { name: "ŞEHRİYELİ PİRİNÇ PİLAVI", price: 135 },
  { name: "ARPA ŞEHRİYE", price: 135 },
  { name: "PENNE MAKARNA", price: 135 },
  { name: "NOHUTLU PİRİNÇ", price: 135 },
  { name: "BULGUR PİLAVI", price: 135 },
  { name: "TEREYAĞLI ERİŞTE", price: 135 },
  { name: "BASMATİ", price: 135 },
  { name: "MEVSİM SALATA", price: 125 },
  { name: "FIRIN MAKARNA", price: 185 },
];

function fold(value) {
  return value.trim().replace(/\s+/g, " ").toLocaleUpperCase("tr-TR");
}

const db = new PrismaClient({ adapter: createMysqlAdapter() });

async function main() {
  let category = await db.mealCategory.findFirst({ where: { name: "Pilavlar" } });
  if (!category) {
    category = await db.mealCategory.create({
      data: {
        id: `cat-${choiceSlug("Pilavlar")}`,
        name: "Pilavlar",
        sortOrder: 10,
        active: true,
      },
    });
    console.log("Kategori oluşturuldu: Pilavlar");
  }

  const dishIds = [];
  for (const item of PILAVLAR) {
    const existing = await db.mealDish.findFirst({
      where: { slot: "MAIN", name: { equals: item.name } },
    });
    if (existing) {
      const updated = await db.mealDish.update({
        where: { id: existing.id },
        data: {
          categoryId: category.id,
          price: item.price,
          active: true,
          choiceKey: existing.choiceKey || choiceSlug(item.name),
        },
      });
      dishIds.push(updated.id);
      console.log(`Güncellendi: ${item.name}`);
      continue;
    }
    const created = await db.mealDish.create({
      data: {
        name: item.name,
        categoryId: category.id,
        slot: "MAIN",
        price: item.price,
        active: true,
        choiceKey: choiceSlug(item.name),
      },
    });
    dishIds.push(created.id);
    console.log(`Eklendi: ${item.name}`);
  }

  const menus = await db.mealMenu.findMany({
    where: { published: true, date: { gte: new Date(new Date().toISOString().slice(0, 10)) } },
    include: { items: { select: { id: true, dishId: true, name: true, sortOrder: true } } },
    orderBy: { date: "asc" },
  });

  for (const menu of menus) {
    const have = new Set(
      menu.items
        .map((item) => item.dishId)
        .filter(Boolean)
        .concat(
          menu.items
            .filter((item) => PILAVLAR.some((row) => fold(row.name) === fold(item.name)))
            .map((item) => item.dishId)
            .filter(Boolean),
        ),
    );
    let sortOrder = menu.items.reduce((max, item) => Math.max(max, item.sortOrder ?? 0), 0);
    for (const dishId of dishIds) {
      if (have.has(dishId)) {
        continue;
      }
      const dish = await db.mealDish.findUnique({ where: { id: dishId } });
      if (!dish) {
        continue;
      }
      const sameName = menu.items.find((item) => fold(item.name) === fold(dish.name));
      if (sameName) {
        await db.mealMenuItem.update({
          where: { id: sameName.id },
          data: { dishId: dish.id, slot: "MAIN", price: dish.price, available: true, choiceKey: dish.choiceKey },
        });
        console.log(`Menü bağlandı: ${menu.date.toISOString().slice(0, 10)} ${dish.name}`);
        continue;
      }
      sortOrder += 1;
      await db.mealMenuItem.create({
        data: {
          menuId: menu.id,
          dishId: dish.id,
          name: dish.name,
          slot: "MAIN",
          price: dish.price,
          choiceKey: dish.choiceKey,
          sortOrder,
          available: true,
        },
      });
      console.log(`Menüye eklendi: ${menu.date.toISOString().slice(0, 10)} ${dish.name}`);
    }
  }

  console.log(`Tamam: ${dishIds.length} pilav, ${menus.length} yayınlı menü tarandı.`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });
