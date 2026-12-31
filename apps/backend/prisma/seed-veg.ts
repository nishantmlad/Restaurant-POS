import { PrismaClient, IngredientUnit } from '@prisma/client';

const prisma = new PrismaClient();

const INVENTORY_ITEMS: {
  name: string;
  sku: string;
  unit: IngredientUnit;
  currentStock: number;
  reorderLevel: number;
  costPerUnit: number;
}[] = [
  { name: 'Paneer (Cottage Cheese)', sku: 'INV-PAN-01', unit: 'KG', currentStock: 25, reorderLevel: 5, costPerUnit: 340 },
  { name: 'Basmati Rice', sku: 'INV-RIC-01', unit: 'KG', currentStock: 50, reorderLevel: 10, costPerUnit: 110 },
  { name: 'Whole Wheat Flour (Atta)', sku: 'INV-ATT-01', unit: 'KG', currentStock: 40, reorderLevel: 10, costPerUnit: 45 },
  { name: 'Maida (Refined Flour)', sku: 'INV-MAI-01', unit: 'KG', currentStock: 30, reorderLevel: 8, costPerUnit: 42 },
  { name: 'Amul Butter', sku: 'INV-BUT-01', unit: 'KG', currentStock: 15, reorderLevel: 3, costPerUnit: 520 },
  { name: 'Fresh Cream', sku: 'INV-CRM-01', unit: 'L', currentStock: 12, reorderLevel: 3, costPerUnit: 220 },
  { name: 'Tomatoes', sku: 'INV-TOM-01', unit: 'KG', currentStock: 35, reorderLevel: 8, costPerUnit: 40 },
  { name: 'Onions', sku: 'INV-ONI-01', unit: 'KG', currentStock: 45, reorderLevel: 10, costPerUnit: 35 },
  { name: 'Potatoes', sku: 'INV-POT-01', unit: 'KG', currentStock: 40, reorderLevel: 10, costPerUnit: 30 },
  { name: 'Black Lentils (Urad Dal)', sku: 'INV-DAL-01', unit: 'KG', currentStock: 20, reorderLevel: 5, costPerUnit: 140 },
  { name: 'Yellow Lentils (Toor Dal)', sku: 'INV-DAL-02', unit: 'KG', currentStock: 20, reorderLevel: 5, costPerUnit: 135 },
  { name: 'Cooking Oil', sku: 'INV-OIL-01', unit: 'L', currentStock: 30, reorderLevel: 8, costPerUnit: 145 },
  { name: 'Milk', sku: 'INV-MLK-01', unit: 'L', currentStock: 25, reorderLevel: 6, costPerUnit: 62 },
  { name: 'Hakka Noodles Pack', sku: 'INV-NOD-01', unit: 'PCS', currentStock: 60, reorderLevel: 15, costPerUnit: 48 },
  { name: 'Mango Pulp', sku: 'INV-MNG-01', unit: 'KG', currentStock: 15, reorderLevel: 4, costPerUnit: 180 },
];

const VEG_MENU: {
  category: string;
  sortOrder: number;
  items: { name: string; price: number; description: string }[];
}[] = [
  {
    category: 'Starters & Appetizers',
    sortOrder: 1,
    items: [
      { name: 'Paneer Tikka', price: 280, description: 'Charcoal-grilled cottage cheese marinated in spiced yogurt' },
      { name: 'Crispy Corn', price: 220, description: 'Golden fried sweet corn tossed with onions, chilies, and herbs' },
      { name: 'Hara Bhara Kabab', price: 240, description: 'Spinach, green peas, and potato patties shallow-fried crisp' },
      { name: 'Veg Seekh Kabab', price: 250, description: 'Minced seasonal vegetables skewered and tandoor-roasted' },
      { name: 'Mushroom Tikka', price: 270, description: 'Button mushrooms marinated in tandoori spices and grilled' },
      { name: 'Cheese Corn Balls', price: 230, description: 'Crispy golden balls stuffed with melted cheese and sweet corn' },
      { name: 'Dahi Ke Kabab', price: 260, description: 'Melt-in-mouth hung curd patties with mild spices' },
      { name: 'Paneer Malai Tikka', price: 300, description: 'Creamy cashew-marinated paneer grilled to perfection' },
      { name: 'Aloo Nazakat', price: 210, description: 'Stuffed tandoori baby potatoes with spiced paneer filling' },
    ],
  },
  {
    category: 'Soups & Salads',
    sortOrder: 2,
    items: [
      { name: 'Tomato Basil Soup', price: 160, description: 'Creamy roasted tomato soup served with garlic croutons' },
      { name: 'Sweet Corn Veg Soup', price: 170, description: 'Classic comforting sweet corn soup with finely diced veggies' },
      { name: 'Hot & Sour Veg Soup', price: 175, description: 'Tangy and spicy vegetable broth with tofu and mushrooms' },
      { name: 'Manchow Veg Soup', price: 180, description: 'Spicy garlic-flavored soup topped with crispy fried noodles' },
      { name: 'Cream of Mushroom Soup', price: 190, description: 'Velvety mushroom soup finished with fresh cream' },
      { name: 'Green Garden Salad', price: 130, description: 'Fresh cucumber, tomato, onion, carrot, and lemon wedges' },
      { name: 'Kachumber Salad', price: 140, description: 'Finely chopped veggies tossed with chaat masala and lemon' },
      { name: 'Greek Feta Salad', price: 240, description: 'Crisp lettuce, olives, bell peppers, and feta cheese' },
    ],
  },
  {
    category: 'Main Course',
    sortOrder: 3,
    items: [
      { name: 'Paneer Butter Masala', price: 310, description: 'Cottage cheese cubes simmered in rich tomato-butter gravy' },
      { name: 'Kadai Paneer', price: 300, description: 'Paneer tossed with bell peppers, onions, and freshly ground spices' },
      { name: 'Shahi Paneer', price: 320, description: 'Royal cashew and saffron-infused creamy paneer curry' },
      { name: 'Palak Paneer', price: 290, description: 'Fresh spinach puree cooked with soft paneer cubes and garlic' },
      { name: 'Dal Makhani', price: 260, description: 'Slow-cooked black lentils finished with cream and butter' },
      { name: 'Dal Tadka', price: 210, description: 'Yellow lentils tempered with cumin, garlic, and ghee' },
      { name: 'Malai Kofta', price: 310, description: 'Soft paneer-potato dumplings in a rich, mildly sweet gravy' },
      { name: 'Mix Veg Curry', price: 250, description: 'Seasonal vegetables cooked in spiced onion-tomato masala' },
      { name: 'Chana Masala', price: 230, description: 'Punjabi-style chickpeas simmered in tangy spiced gravy' },
    ],
  },
  {
    category: 'Breads & Rotis',
    sortOrder: 4,
    items: [
      { name: 'Tandoori Roti', price: 35, description: 'Whole wheat flatbread baked in a clay tandoor' },
      { name: 'Butter Tandoori Roti', price: 45, description: 'Tandoori roti brushed with melted butter' },
      { name: 'Plain Naan', price: 50, description: 'Soft refined-flour flatbread baked in tandoor' },
      { name: 'Butter Naan', price: 60, description: 'Soft tandoor-baked flatbread brushed with melted butter' },
      { name: 'Garlic Naan', price: 75, description: 'Naan topped with roasted minced garlic and coriander' },
      { name: 'Cheese Garlic Naan', price: 110, description: 'Stuffed with mozzarella cheese and topped with garlic butter' },
      { name: 'Laccha Paratha', price: 65, description: 'Flaky, multi-layered whole wheat tandoori paratha' },
      { name: 'Aloo Kulcha', price: 85, description: 'Tandoori flatbread stuffed with spiced mashed potatoes' },
      { name: 'Paneer Kulcha', price: 100, description: 'Stuffed with grated spiced paneer and fresh herbs' },
    ],
  },
  {
    category: 'Rice & Biryani',
    sortOrder: 5,
    items: [
      { name: 'Steamed Basmati Rice', price: 150, description: 'Fluffy long-grain steamed basmati rice' },
      { name: 'Jeera Rice', price: 180, description: 'Basmati rice tempered with roasted cumin seeds and ghee' },
      { name: 'Veg Pulao', price: 220, description: 'Fragrant rice cooked with mixed vegetables and whole spices' },
      { name: 'Peas Pulao', price: 200, description: 'Aromatic basmati rice tossed with sweet green peas' },
      { name: 'Veg Dum Biryani', price: 290, description: 'Fragrant basmati rice layered with spiced vegetables and saffron' },
      { name: 'Paneer Tikka Biryani', price: 330, description: 'Smoky paneer tikka layered with saffron basmati rice' },
      { name: 'Hyderabadi Veg Biryani', price: 300, description: 'Spicy dum-cooked biryani served with mirchi ka salan and raita' },
      { name: 'Curd Rice', price: 170, description: 'Comforting yogurt rice tempered with mustard seeds and curry leaves' },
    ],
  },
  {
    category: 'Chinese & Wok',
    sortOrder: 6,
    items: [
      { name: 'Veg Hakka Noodles', price: 240, description: 'Wok-tossed noodles with crisp seasonal vegetables and soy' },
      { name: 'Schezwan Veg Noodles', price: 260, description: 'Spicy wok-tossed noodles in house Schezwan sauce' },
      { name: 'Veg Fried Rice', price: 230, description: 'Classic stir-fried rice with mixed vegetables and spring onions' },
      { name: 'Schezwan Fried Rice', price: 250, description: 'Fiery Schezwan-style vegetable fried rice' },
      { name: 'Veg Manchurian (Dry)', price: 240, description: 'Crispy vegetable balls tossed in tangy garlic-soy sauce' },
      { name: 'Veg Manchurian (Gravy)', price: 250, description: 'Vegetable dumplings in savory Indo-Chinese gravy' },
      { name: 'Chilli Paneer (Dry)', price: 280, description: 'Crispy paneer cubes tossed with bell peppers and green chilies' },
      { name: 'Veg Spring Rolls', price: 220, description: 'Crispy fried rolls stuffed with spiced julienned vegetables' },
    ],
  },
  {
    category: 'Beverages & Shakes',
    sortOrder: 7,
    items: [
      { name: 'Mango Lassi', price: 130, description: 'Chilled sweet yogurt smoothie blended with Alphonso mango' },
      { name: 'Sweet Lassi', price: 100, description: 'Traditional thick churned sweet yogurt drink' },
      { name: 'Masala Chaas', price: 70, description: 'Spiced buttermilk with roasted cumin, mint, and black salt' },
      { name: 'Fresh Lime Soda', price: 80, description: 'Refreshing lemon soda (sweet, salted, or mixed)' },
      { name: 'Cold Coffee', price: 140, description: 'Creamy iced coffee blended with vanilla ice cream' },
      { name: 'Oreo Shake', price: 160, description: 'Thick chocolate-vanilla milkshake blended with Oreo cookies' },
      { name: 'Virgin Mojito', price: 130, description: 'Muddled fresh mint, lime, and sparkling soda over ice' },
      { name: 'Masala Chai', price: 50, description: 'Hot brewed Indian tea infused with ginger and cardamom' },
    ],
  },
  {
    category: 'Desserts',
    sortOrder: 8,
    items: [
      { name: 'Gulab Jamun (2 pcs)', price: 110, description: 'Warm milk-solid dumplings soaked in cardamom rose syrup' },
      { name: 'Rasmalai (2 pcs)', price: 140, description: 'Soft cottage cheese patties in chilled saffron-pistachio milk' },
      { name: 'Gajar Ka Halwa', price: 160, description: 'Slow-cooked carrot pudding with khoya, ghee, and dry fruits' },
      { name: 'Moong Dal Halwa', price: 170, description: 'Rich golden lentil halwa garnished with roasted almonds' },
      { name: 'Sizzling Brownie with Ice Cream', price: 220, description: 'Warm chocolate brownie topped with vanilla ice cream and fudge' },
      { name: 'Vanilla Ice Cream', price: 90, description: 'Two scoops of classic creamy vanilla ice cream' },
      { name: 'Chocolate Ice Cream', price: 100, description: 'Two scoops of rich Belgian chocolate ice cream' },
      { name: 'Matka Kulfi', price: 130, description: 'Traditional dense saffron-pistachio kulfi served in a clay pot' },
    ],
  },
  {
    category: 'Combos & Thalis',
    sortOrder: 9,
    items: [
      { name: 'Executive Veg Thali', price: 340, description: 'Paneer curry, dal, 2 rotis, jeera rice, salad, and gulab jamun' },
      { name: 'Maharaja Special Thali', price: 460, description: '2 paneer curries, dal makhani, 2 naans, pulao, raita, papad, and 2 sweets' },
      { name: 'Mini Veg Thali', price: 250, description: 'Dal tadka, mix veg, 2 rotis, steamed rice, and pickle' },
      { name: 'Chinese Veg Combo', price: 310, description: 'Veg fried rice or hakka noodles paired with veg manchurian gravy' },
      { name: 'Chilli Paneer Noodle Bowl', price: 330, description: 'Hakka noodles served with saucy chilli paneer' },
      { name: 'Dal Makhani & Naan Combo', price: 270, description: 'Creamy dal makhani served with 2 butter naans and onion salad' },
      { name: 'Paneer Butter Masala & Rice Bowl', price: 290, description: 'Paneer butter masala served over fragrant jeera rice' },
      { name: 'Chole Bhature Combo', price: 220, description: 'Spiced Punjabi chole served with 2 fluffy bhaturas and pickle' },
    ],
  },
];

async function main() {
  const branch = await prisma.branch.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!branch) {
    throw new Error('No branch found in database. Please sign up / create a restaurant first.');
  }

  console.log(`Seeding veg inventory, categories, and menu items for branch: ${branch.name} (${branch.id})`);

  // 1. Seed Inventory (Ingredients)
  for (const inv of INVENTORY_ITEMS) {
    const existing = await prisma.ingredient.findFirst({
      where: { branchId: branch.id, name: inv.name },
    });
    if (!existing) {
      await prisma.ingredient.create({
        data: {
          branchId: branch.id,
          name: inv.name,
          sku: inv.sku,
          unit: inv.unit,
          currentStock: inv.currentStock,
          reorderLevel: inv.reorderLevel,
          costPerUnit: inv.costPerUnit,
          isActive: true,
        },
      });
    }
  }
  console.log(`✓ Seeded ${INVENTORY_ITEMS.length} inventory items`);

  // 2. Seed Veg Categories & Menu Items
  let totalItems = 0;
  for (const group of VEG_MENU) {
    let category = await prisma.menuCategory.findFirst({
      where: { branchId: branch.id, name: group.category },
    });
    if (!category) {
      category = await prisma.menuCategory.create({
        data: {
          branchId: branch.id,
          name: group.category,
          sortOrder: group.sortOrder,
          isActive: true,
          showOnWebsite: true,
        },
      });
    }

    for (const item of group.items) {
      const existingItem = await prisma.menuItem.findFirst({
        where: { branchId: branch.id, categoryId: category.id, name: item.name },
      });
      if (!existingItem) {
        await prisma.menuItem.create({
          data: {
            branchId: branch.id,
            categoryId: category.id,
            name: item.name,
            description: item.description,
            price: item.price,
            isVeg: true,
            isAvailable: true,
            showOnWebsite: true,
          },
        });
      }
      totalItems++;
    }
  }
  console.log(`✓ Seeded ${VEG_MENU.length} categories and ${totalItems} veg menu items`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
