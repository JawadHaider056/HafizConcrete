// Editable brand content. Phone, address, WhatsApp and map are NOT here: the owner sets them in Admin > Settings.
export const COMPANY = {
  name: "HAFIZ CONCRETE",
  tagline: "Building Strength. Delivering Quality.",
  owners: ["Salman Akram", "Rizwan Aslam"],
  developer: "Muhammad Jawad Haider",
  intro:
    "HAFIZ CONCRETE is a family-owned factory manufacturing precast concrete slabs and girders in fixed, standard sizes for builders, contractors and homeowners.",
  mission:
    "To manufacture dependable concrete slabs and girders, deliver them when promised, and deal with every customer honestly and directly.",
  vision:
    "To be the construction trade's first-choice supplier of precast slabs and girders through consistent quality and straightforward service.",
  values: [
    { title: "Quality first", text: "Every slab and girder is made to a fixed, standard size so what you order is what arrives." },
    { title: "Honest dealing", text: "Clear quantities, clear records and clear accounts for every customer." },
    { title: "Reliability", text: "Stock and orders are tracked precisely, so we only promise what we can supply." },
    { title: "Family responsibility", text: "A family business that stands behind its work and its name." },
  ],
};

export const IMAGES = {
  // Replace these files in /public/images to change visuals site-wide.
  hero: "/images/factory-yard.jpg",
  heroSmall: "/images/factory-yard-sm.jpg",
  slab: "/images/slab.png",
  girder: "/images/girder.png",
};

export const PRODUCT_COPY = {
  slab: {
    title: "Concrete Slabs",
    blurb: "Precast concrete slabs in 11 standard sizes for roofing, flooring and cover work. Consistent thickness, flat finish and ready to lift into place.",
    points: ["11 standard sizes", "Widths of 1'-0\" and 1'-6\"", "Lengths from 3'-0\" to 6'-0\""],
  },
  girder: {
    title: "Concrete Girders",
    blurb: "Precast I-section girders to carry slabs across spans. Two section sizes, 21 standard lengths, built for dependable load-bearing.",
    points: ["21 standard sizes", "4' × 10\" section: 10'-0\" to 18'-0\"", "5' × 13\" section: 19'-0\" to 24'-0\""],
  },
} as const;
