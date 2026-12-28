// Non-solid street dressing. Collision remains owned by each district rule.
export const streetSets = [
  {
    name: "کوچه‌آینه",
    sky: "#143a45",
    grout: "#152a35",
    glass: "#5bb8bf",
    props: [
      { x: 18, z: 25, r: 2.2, kind: "shop", label: "پیک آوا" },
      { x: 29.4, z: 20.2, r: 2.0, kind: "shop", label: "آینه‌فروشی" },
      { x: 27.8, z: 10.1, r: 1.85, kind: "rail", label: "ایستگاه" },
      { x: 20.7, z: 10.8, r: 1.95, kind: "shop", label: "برج آینه" },
      { x: 32.8, z: 29.0, r: 2.4, kind: "rail", label: "خط آبی" },
    ],
    lamps: [
      [19.7, 21],
      [27.6, 23.0],
      [29.5, 16.6],
      [21.4, 8.4],
      [37, 18],
    ],
  },
  {
    name: "میدان ساعت",
    sky: "#542f32",
    grout: "#483040",
    glass: "#f9b97e",
    props: [
      { x: 20, z: 25.4, r: 1.9, kind: "rail", label: "بازار شب" },
      { x: 31.0, z: 25.2, r: 1.9, kind: "shop", label: "تعمیر ساعت" },
      { x: 25.0, z: 11.1, r: 1.7, kind: "rail", label: "میدان" },
      { x: 34, z: 19, r: 2, kind: "shop", label: "برج ناقوس" },
    ],
    lamps: [
      [15.7, 22],
      [22, 27.8],
      [27, 27.8],
      [31.6, 21.1],
      [29, 16],
      [20, 17.2],
    ],
  },
  {
    name: "تپهٔ فرستنده",
    sky: "#442f63",
    grout: "#30274c",
    glass: "#caa8ff",
    props: [
      { x: 19.8, z: 24.4, r: 2.05, kind: "rail", label: "مسیر برج" },
      { x: 28.9, z: 23.4, r: 1.85, kind: "rail", label: "خط سیگنال" },
      { x: 17.0, z: 18.6, r: 1.7, kind: "shop", label: "ایستگاه کوه" },
      { x: 33.1, z: 16.4, r: 1.6, kind: "rail", label: "پخش" },
    ],
    lamps: [
      [21.4, 22.6],
      [27.9, 21],
      [29.5, 16.1],
      [18.6, 16.8],
      [24.5, 18.0],
      [34.5, 19.2],
    ],
  },
];
