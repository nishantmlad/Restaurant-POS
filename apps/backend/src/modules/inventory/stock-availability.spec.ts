import { ConflictException } from '@nestjs/common';
import { InventoryService } from './inventory.service';

describe('InventoryService Stock Availability & Protection', () => {
  const branchId = 'test-branch-1';

  it('marks items with negative or depleted recipe ingredients as out of stock', async () => {
    const mockPrisma = {
      ingredient: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'paneer-1',
            name: 'Amul Paneer',
            currentStock: -6.3, // As seen in user screenshot!
            unit: 'KG',
            isActive: true,
          },
          {
            id: 'rice-1',
            name: 'Basmati Rice',
            currentStock: 86,
            unit: 'KG',
            isActive: true,
          },
        ]),
      },
      menuItem: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'chilli-paneer',
            name: 'Chilli Paneer',
            isActive: true,
            isCombo: false,
            inventoryTracking: 'RECIPE',
            stockIngredientId: null,
            stockQuantityPerSale: 1,
            recipeLines: [{ ingredientId: 'paneer-1', quantity: 0.25 }],
            comboComponents: [],
          },
          {
            id: 'plain-rice',
            name: 'Plain Rice',
            isActive: true,
            isCombo: false,
            inventoryTracking: 'RECIPE',
            stockIngredientId: null,
            stockQuantityPerSale: 1,
            recipeLines: [{ ingredientId: 'rice-1', quantity: 0.2 }],
            comboComponents: [],
          },
          {
            id: 'water-bottle',
            name: 'Mineral Water',
            isActive: true,
            isCombo: false,
            inventoryTracking: 'NONE',
            stockIngredientId: null,
            stockQuantityPerSale: 1,
            recipeLines: [],
            comboComponents: [],
          },
        ]),
      },
    };

    const service = new InventoryService(
      mockPrisma as never,
      {} as never,
      {} as never,
    );

    const result = await service.getStockAvailability(branchId);

    // Chilli Paneer should be Out of Stock because Amul Paneer is -6.3 KG
    const paneerStatus = result.get('chilli-paneer');
    expect(paneerStatus?.isOutOfStock).toBe(true);
    expect(paneerStatus?.portionsAvailable).toBe(0);
    expect(paneerStatus?.reason).toContain('Amul Paneer is out of stock');

    // Plain Rice should be in stock (86 KG / 0.2 = 430 portions)
    const riceStatus = result.get('plain-rice');
    expect(riceStatus?.isOutOfStock).toBe(false);
    expect(riceStatus?.portionsAvailable).toBe(430);

    // Untracked items are always in stock
    const waterStatus = result.get('water-bottle');
    expect(waterStatus?.isOutOfStock).toBe(false);
    expect(waterStatus?.portionsAvailable).toBe(Infinity);
  });

  it('assertStockAvailable blocks orders for depleted ingredients with ITEM_UNAVAILABLE', async () => {
    const mockPrisma = {
      comboComponent: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      menuItem: {
        findMany: jest.fn().mockImplementation(({ where }) => {
          return [
            {
              id: 'chilli-paneer',
              name: 'Chilli Paneer',
              isCombo: false,
              inventoryTracking: 'RECIPE',
              stockIngredientId: null,
              stockQuantityPerSale: 1,
              recipeLines: [{ ingredientId: 'paneer-1', quantity: 0.25 }],
            },
          ];
        }),
      },
      ingredient: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'paneer-1',
            name: 'Amul Paneer',
            currentStock: -6.3,
            unit: 'KG',
            isActive: true,
          },
        ]),
      },
    };

    const service = new InventoryService(
      mockPrisma as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.assertStockAvailable(branchId, [
        { menuItemId: 'chilli-paneer', quantity: 1 },
      ]),
    ).rejects.toThrow(ConflictException);

    try {
      await service.assertStockAvailable(branchId, [
        { menuItemId: 'chilli-paneer', quantity: 1 },
      ]);
    } catch (err: any) {
      expect(err.getResponse().code).toBe('ITEM_UNAVAILABLE');
      expect(err.getResponse().unavailableItemIds).toContain('chilli-paneer');
      expect(err.getResponse().message).toContain('Amul Paneer');
    }
  });
});

