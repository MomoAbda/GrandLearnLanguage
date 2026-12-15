/**
 * Objets et services. Prix en dinars algériens (DA) cohérents avec un quartier populaire d'Alger.
 * Les noms en langue cible sont dans les packs de langue (language/<id>/index.ts → items).
 */
import type { ItemDef } from './schemas';

export const ITEMS: ItemDef[] = [
  { id: 'baguette', icon: '🥖', basePrice: 15, category: 'food', hunger: 15 },
  { id: 'khobz_eddar', icon: '🍞', basePrice: 60, category: 'food', hunger: 25 },
  { id: 'msemen', icon: '🫓', basePrice: 40, category: 'food', hunger: 20 },
  { id: 'croissant', icon: '🥐', basePrice: 40, category: 'food', hunger: 15 },
  { id: 'milk', icon: '🥛', basePrice: 25, category: 'drink', hunger: 5 },
  { id: 'sugar', icon: '🧂', basePrice: 110, category: 'food' },
  { id: 'coffee_pack', icon: '🫘', basePrice: 260, category: 'food' },
  { id: 'eggs', icon: '🥚', basePrice: 120, category: 'food', hunger: 10 },
  { id: 'oil', icon: '🫒', basePrice: 250, category: 'food' },
  { id: 'water', icon: '💧', basePrice: 40, category: 'drink', energy: 5 },
  { id: 'sim_card', icon: '📶', basePrice: 100, category: 'object' },
  { id: 'phone_credit', icon: '📱', basePrice: 200, category: 'service' },
  { id: 'tomatoes', icon: '🍅', basePrice: 120, category: 'food', hunger: 5 },
  { id: 'potatoes', icon: '🥔', basePrice: 70, category: 'food' },
  { id: 'onions', icon: '🧅', basePrice: 60, category: 'food' },
  { id: 'oranges', icon: '🍊', basePrice: 200, category: 'food', hunger: 8 },
  { id: 'dates', icon: '🌴', basePrice: 600, category: 'food', hunger: 10 },
  { id: 'mint', icon: '🌿', basePrice: 30, category: 'food' },
  { id: 'sardines', icon: '🐟', basePrice: 400, category: 'food' },
  { id: 'coffee_cup', icon: '☕', basePrice: 50, category: 'drink', energy: 25 },
  { id: 'tea_cup', icon: '🍵', basePrice: 40, category: 'drink', energy: 15 },
  { id: 'juice', icon: '🧃', basePrice: 100, category: 'drink', energy: 10 },
  { id: 'chorba', icon: '🥣', basePrice: 150, category: 'food', hunger: 35 },
  { id: 'loubia', icon: '🫘', basePrice: 200, category: 'food', hunger: 40 },
  { id: 'garantita', icon: '🥪', basePrice: 50, category: 'food', hunger: 30 },
  { id: 'couscous', icon: '🍛', basePrice: 450, category: 'food', hunger: 60 },
  { id: 'paracetamol', icon: '💊', basePrice: 120, category: 'health', energy: 20 },
  { id: 'syrup', icon: '🧴', basePrice: 350, category: 'health' },
  { id: 'stamp', icon: '📮', basePrice: 25, category: 'object' },
  { id: 'envelope', icon: '✉️', basePrice: 20, category: 'object' },
  { id: 'bus_ticket', icon: '🎫', basePrice: 30, category: 'ticket' },
  { id: 'taxi_ride', icon: '🚕', basePrice: 50, category: 'service' },
  { id: 'registration', icon: '📝', basePrice: 2000, category: 'service' },
  { id: 'notebook', icon: '📓', basePrice: 100, category: 'object' },
  { id: 'tire_repair', icon: '🛞', basePrice: 500, category: 'service' },
  { id: 'account', icon: '🏦', basePrice: 0, category: 'service' },
  { id: 'coffee_gift', icon: '☕', basePrice: 0, category: 'drink', energy: 20 },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
