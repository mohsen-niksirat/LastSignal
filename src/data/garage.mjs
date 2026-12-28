// Stable internal IDs: preserve these when adding items. All balances here are earned offline.
export const skins = Object.freeze(
  [
    {
      id: 0,
      sku: "courier-coral",
      name: "کت پیک",
      cost: 0,
      kind: "coins",
      color: "#f07360",
      note: "کت مرجانی",
    },
    {
      id: 1,
      sku: "courier-mint",
      name: "بادپناه",
      cost: 40,
      kind: "coins",
      color: "#73dbb1",
      note: "کت سبز نعنایی",
    },
    {
      id: 2,
      sku: "courier-violet",
      name: "فرکانس بنفش",
      cost: 4,
      kind: "gems",
      color: "#a889fc",
      note: "کت بنفش",
    },
    {
      id: 3,
      sku: "courier-saffron",
      name: "زعفران",
      cost: 75,
      kind: "coins",
      color: "#ffc344",
      note: "کت طلایی",
    },
    {
      id: 4,
      sku: "courier-ice",
      name: "خط یخی",
      cost: 7,
      kind: "gems",
      color: "#75d8ff",
      note: "کت آبی یخی",
    },
    {
      id: 5,
      sku: "courier-rose",
      name: "شفق",
      cost: 12,
      kind: "gems",
      color: "#ff83c3",
      note: "کت صورتی شفق",
    },
  ].map(Object.freeze),
);

export const workshop = Object.freeze(
  [
    {
      id: "chassis",
      name: "تقویت شاسی",
      costs: [26, 64],
      effect: "در داستان، ظرفیت بدنه در هر سطح ۸ واحد بیشتر می‌شود.",
    },
    {
      id: "sensor",
      name: "حسگر بار",
      costs: [34, 76],
      effect: "در داستان، برد جذب در هر سطح ۰٫۳۵ واحد بیشتر می‌شود.",
    },
    {
      id: "reserve",
      name: "کیت تنظیم",
      costs: [32, 70],
      effect: "در داستان، هر سطح یک بار فرصت تعویض گزینه‌های ارتقا می‌دهد.",
    },
  ].map(({ costs, ...item }) =>
    Object.freeze({ ...item, costs: Object.freeze(costs) }),
  ),
);

export const medals = Object.freeze(
  [
    {
      id: "patrol",
      name: "آخرین پیک",
      note: "هر سه ایستگاه گشت خاموشی را وصل کن و سالم بیرون بیا.",
      gems: 3,
      achieved: (run) => run.patrol?.extracted && run.patrol.links === 3,
    },
    {
      id: "express",
      name: "سفارش بی‌وقفه",
      note: "سفارش فوری کوچه‌آینه و باس را در یک دور تمام کن.",
      gems: 1,
      achieved: (run, campaign) => campaign.expressClear,
    },
    {
      id: "circuit",
      name: "هر سه چراغ",
      note: "هر سه محله را تمام کن.",
      gems: 2,
      achieved: (run, campaign) => campaign.times.every(Boolean),
    },
    {
      id: "incident",
      name: "شبکهٔ امن",
      note: "یک مزاحمِ فرکانس را دفع کن و همان دور را ببر.",
      gems: 2,
      achieved: (run) => run.incident?.state === "won",
    },
    {
      id: "night",
      name: "شب‌گرد",
      note: "در یک محله شیفت شب را با موفقیت تمام کن.",
      gems: 2,
      achieved: (run, campaign) => campaign.nightTimes.some(Boolean),
    },
    {
      id: "workbench",
      name: "زنجیرهٔ کامل",
      note: "با تله‌گذار ترکیب مدار را فعال کن و همان دور را ببر.",
      gems: 2,
      achieved: (run) => run.loadoutId === "relay" && run.combo,
    },
    {
      id: "stories",
      name: "دو سرانجام",
      note: "هر دو پایانِ تپهٔ فرستنده را ثبت کن.",
      gems: 3,
      achieved: (run, campaign) => campaign.endings === 3,
    },
  ].map(Object.freeze),
);
