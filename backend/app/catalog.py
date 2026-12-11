"""Fixed business data: the product catalogue.

These sizes are copied EXACTLY from the owners' original application and must not be
changed, renamed or re-ordered. They are seeded into the database (table `products`)
and the database is then the single source of truth for both the public site and admin.
"""

SLAB_SIZES = [
    "3'-0\" x 1'-6\"",
    "3'-0\" x 1'-0\"",
    "3'-6\" x 1'-6\"",
    "3'-6\" x 1'-0\"",
    "4'-0\" x 1'-6\"",
    "4'-0\" x 1'-0\"",
    "4'-6\" x 1'-6\"",
    "4'-6\" x 1'-0\"",
    "5'-0\" x 1'-6\"",
    "5'-6\" x 1'-6\"",
    "6'-0\" x 1'-6\"",
]

GIRDER_4X10 = [
    "4' \u00d7 10\" \u00d7 10'-0\"",
    "4' \u00d7 10\" \u00d7 10'-6\"",
    "4' \u00d7 10\" \u00d7 11'-0\"",
    "4' \u00d7 10\" \u00d7 11'-6\"",
    "4' \u00d7 10\" \u00d7 12'-0\"",
    "4' \u00d7 10\" \u00d7 12'-6\"",
    "4' \u00d7 10\" \u00d7 13'-0\"",
    "4' \u00d7 10\" \u00d7 13'-6\"",
    "4' \u00d7 10\" \u00d7 14'-0\"",
    "4' \u00d7 10\" \u00d7 14'-6\"",
    "4' \u00d7 10\" \u00d7 15'-0\"",
    "4' \u00d7 10\" \u00d7 15'-6\"",
    "4' \u00d7 10\" \u00d7 16'-0\"",
    "4' \u00d7 10\" \u00d7 17'-0\"",
    "4' \u00d7 10\" \u00d7 18'-0\"",
]

GIRDER_5X13 = [
    "5' \u00d7 13\" \u00d7 19'-0\"",
    "5' \u00d7 13\" \u00d7 20'-0\"",
    "5' \u00d7 13\" \u00d7 21'-0\"",
    "5' \u00d7 13\" \u00d7 22'-0\"",
    "5' \u00d7 13\" \u00d7 23'-0\"",
    "5' \u00d7 13\" \u00d7 24'-0\"",
]

GIRDER_SIZES = GIRDER_4X10 + GIRDER_5X13

CATEGORIES = ("slab", "girder")


def catalog_rows():
    """Yield (category, size_label, group_label, sort_order)."""
    for i, s in enumerate(SLAB_SIZES, start=1):
        yield "slab", s, None, i
    for i, s in enumerate(GIRDER_4X10, start=1):
        yield "girder", s, "4 \u00d7 10 Girders", i
    for j, s in enumerate(GIRDER_5X13, start=len(GIRDER_4X10) + 1):
        yield "girder", s, "5 \u00d7 13 Girders", j
