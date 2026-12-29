export const FREE_EXTRA_CATEGORIES = ["Yan Ürünler", "Pilavlar", "Tatlılar"];

export function mealGroup(choiceKey) {
  const raw = choiceKey?.split("|")[0]?.trim() ?? "";
  if (raw.endsWith(":salad")) {
    return { key: raw.slice(0, -6), mode: "salad" };
  }
  if (raw.endsWith(":or")) {
    return { key: raw.slice(0, -3), mode: "or" };
  }
  return { key: raw, mode: "and" };
}

export function sharesGroup(choiceKey, key) {
  return key.length > 0 && (choiceKey ?? "").split("|").includes(key);
}

export function itemCategoryName(item) {
  return item?.categoryName ?? item?.dish?.category?.name ?? "";
}

export function isFreeExtraItem(item) {
  if (!item) {
    return false;
  }
  if (item.slot === "DESSERT") {
    return true;
  }
  return item.slot === "MAIN" && FREE_EXTRA_CATEGORIES.includes(itemCategoryName(item));
}

export function isMealMainItem(item) {
  return item?.slot === "MAIN" && !isFreeExtraItem(item);
}

function clean(value) {
  const text = value?.trim() ?? "";
  return text.length > 0 ? text : null;
}

export function collectExtraItemIds(input) {
  const listed = Array.isArray(input?.extraItemIds)
    ? input.extraItemIds
    : typeof input?.extraItemIds === "string"
      ? [input.extraItemIds]
      : [];
  const legacy = clean(input?.dessertItemId);
  const ids = [...listed.map((id) => clean(String(id ?? ""))), legacy].filter(Boolean);
  return [...new Set(ids)];
}

export function resolveMealSelection(items, input) {
  const note = clean(input.note);
  if (note && note.length > 300) {
    return { ok: false, message: "Sipariş notu 300 karakteri aşamaz." };
  }
  if (input.absent) {
    return {
      ok: true,
      absent: true,
      itemId: null,
      soupItemId: null,
      sideItemId: null,
      dessertItemId: null,
      extraItemIds: [],
      note,
    };
  }

  const slotted = items.some((item) => item.slot);
  const mainId = clean(input.mainItemId) ?? clean(input.itemId);
  const soupId = clean(input.soupItemId);
  const sideId = clean(input.sideItemId);
  const extraItemIds = collectExtraItemIds(input);

  if (!slotted) {
    const legacy = items.find((item) => item.id === mainId);
    if (!mainId || !legacy) {
      return { ok: false, message: "Seçilen yemek bu menüde yok." };
    }
    if (legacy.available === false) {
      return { ok: false, message: "Seçtiğiniz yemek menüden çıkarıldı. Yeni seçim yapın." };
    }
    if (soupId || sideId || extraItemIds.length > 0) {
      return { ok: false, message: "Bu menüde çorba ve garnitür seçimi yok." };
    }
    return {
      ok: true,
      absent: false,
      itemId: mainId,
      soupItemId: null,
      sideItemId: null,
      dessertItemId: null,
      extraItemIds: [],
      note,
    };
  }

  const byId = new Map(items.map((item) => [item.id, item]));
  if (!mainId && extraItemIds.length > 0) {
    if (soupId || sideId) return { ok: false, message: "Ana yemek olmadan yalnızca yan ürün, pilav veya tatlı seçilebilir." };
    const extras = extraItemIds.map((id) => byId.get(id));
    if (extras.some((item) => !item || !isFreeExtraItem(item) || item.available === false)) {
      return { ok: false, message: "Ekstra seçimi menüdeki mevcut yan ürün, pilav veya tatlılarla eşleşmiyor." };
    }
    return {
      ok: true, absent: false, itemId: null, soupItemId: null, sideItemId: null,
      dessertItemId: extraItemIds[0], extraItemIds, note,
    };
  }
  const main = mainId ? byId.get(mainId) : undefined;
  if (!main || main.slot !== "MAIN") {
    return { ok: false, message: "Ana yemek seçilmelidir." };
  }
  if (main.available === false) {
    return { ok: false, message: "Seçtiğiniz yemek menüden çıkarıldı. Yeni seçim yapın." };
  }
  const group = mealGroup(main.choiceKey);
  const groupKey = group.key;
  if (!groupKey) {
    if (!soupId || !sideId) {
      return { ok: false, message: "Ana yemek, çorba ve garnitür seçilmelidir." };
    }
  }
  const shares = (item) => sharesGroup(item?.choiceKey, groupKey);
  const groupSoups = groupKey ? items.filter((item) => item.slot === "SOUP" && item.available !== false && shares(item)) : [];
  const groupSides = groupKey ? items.filter((item) => item.slot === "SIDE" && item.available !== false && shares(item)) : [];
  const soup = soupId ? byId.get(soupId) : undefined;
  const side = sideId ? byId.get(sideId) : undefined;
  const extras = extraItemIds.map((id) => byId.get(id));
  if (groupKey && (group.mode === "or" || group.mode === "salad")) {
    const salad = group.mode === "salad";
    const withCacik = salad && groupSides.some((item) => (item.name ?? "").toLocaleUpperCase("tr-TR") === "CACIK");
    const sideChoice = withCacik ? "salata veya cacık" : "salata";
    const pickedSoup = Boolean(soup && soup.slot === "SOUP" && shares(soup));
    const pickedSide = Boolean(side && side.slot === "SIDE" && shares(side));
    if (soupId && !pickedSoup) {
      return { ok: false, message: "Bu yemekte listelenen çorbalardan biri seçilmelidir." };
    }
    if (sideId && !pickedSide) {
      return { ok: false, message: salad ? `Bu yemekte yalnızca ${sideChoice} seçilebilir.` : "Pilav olarak yalnızca pirinç veya bulgur seçilebilir." };
    }
    if (pickedSoup && pickedSide) {
      return { ok: false, message: salad ? `Çorba ile ${sideChoice} birlikte seçilemez. Birini seçin.` : "Pilav ve çorba birlikte seçilemez. Birini seçin." };
    }
    if (!pickedSoup && !pickedSide) {
      return { ok: false, message: salad ? `Bu yemekte çorba ya da ${sideChoice} seçilmelidir.` : "Bu yemekte pilav ya da çorba seçilmelidir." };
    }
  } else if (groupKey) {
    if (groupSoups.length > 0 && (!soup || soup.slot !== "SOUP" || !shares(soup))) {
      return { ok: false, message: "Bu yemeğin yanında listelenen çorbalardan biri seçilmelidir." };
    }
    if (groupSoups.length === 0 && soupId) {
      return { ok: false, message: "Bu menüde ayrıca çorba seçimi yok." };
    }
    if (groupSides.length > 0 && (!side || side.slot !== "SIDE" || !shares(side))) {
      return { ok: false, message: "Bu yemeğin yanında listelenen garnitürlerden biri seçilmelidir." };
    }
    if (groupSides.length === 0 && sideId) {
      return { ok: false, message: "Bu menüde ayrıca garnitür seçimi yok." };
    }
  } else if (!soup || soup.slot !== "SOUP" || !side || side.slot !== "SIDE") {
    return { ok: false, message: "Seçimler menüdeki gruplarla eşleşmiyor." };
  }

  for (const [index, extra] of extras.entries()) {
    if (!extra || !isFreeExtraItem(extra)) {
      return { ok: false, message: "Ekstra seçimi menüdeki yan ürün, pilav veya tatlılarla eşleşmiyor." };
    }
    if (extra.available === false) {
      return { ok: false, message: "Seçtiğiniz yemek menüden çıkarıldı. Yeni seçim yapın." };
    }
    if (extra.id === mainId || extra.id === soupId || extra.id === sideId) {
      return { ok: false, message: "Aynı ürün birden fazla kez seçilemez." };
    }
    if (extras.findIndex((item) => item?.id === extra.id) !== index) {
      return { ok: false, message: "Aynı ürün birden fazla kez seçilemez." };
    }
  }

  const chosen = [mainId, soupId, sideId, ...extraItemIds].filter((id) => Boolean(id));
  if (new Set(chosen).size !== chosen.length) {
    return { ok: false, message: "Aynı ürün birden fazla kez seçilemez." };
  }
  if ([soup, side].some((item) => item?.available === false)) {
    return { ok: false, message: "Seçtiğiniz yemek menüden çıkarıldı. Yeni seçim yapın." };
  }

  return {
    ok: true,
    absent: false,
    itemId: mainId,
    soupItemId: soup?.slot === "SOUP" ? soupId ?? null : null,
    sideItemId: side?.slot === "SIDE" ? sideId ?? null : null,
    dessertItemId: extraItemIds[0] ?? null,
    extraItemIds,
    note,
  };
}
