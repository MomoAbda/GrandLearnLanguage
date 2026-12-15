/**
 * Les 12 lieux clés (« hero buildings ») du quartier « Bab El Bahr ».
 * block = [bx, bz] dans la grille 4x4 (bz croît vers la mer, au sud).
 * side = façade tournée vers la rue (north = rue au nord du bloc).
 */
import type { LocationDef } from './schemas';

export const LOCATIONS: LocationDef[] = [
  { id: 'home', fr: 'Ton immeuble', kind: 'interior', icon: '🏠', block: [1, 1], side: 'south', offset: -0.45, size: [12, 16, 10], color: '#f4efe6', theme: 'apartment', hours: [0, 24], topics: ['housing', 'smalltalk'] },
  { id: 'bakery', fr: 'Boulangerie Ammi Salah', kind: 'interior', icon: '🥖', block: [2, 1], side: 'south', offset: -0.35, size: [10, 9, 9], color: '#e9c98f', theme: 'bakery', hours: [6, 20], topics: ['bread'] },
  { id: 'grocery', fr: 'Hanout de Rachid', kind: 'interior', icon: '🛒', block: [1, 1], side: 'east', offset: 0.35, size: [9, 9, 9], color: '#d98e5a', theme: 'grocery', hours: [7, 23], topics: ['groceries', 'phone'] },
  { id: 'cafe', fr: 'Café El Bahdja', kind: 'interior', icon: '☕', block: [2, 2], side: 'north', offset: 0.35, size: [12, 9, 10], color: '#f1e3c8', theme: 'cafe', hours: [6, 23], topics: ['coffee', 'football', 'smalltalk'] },
  { id: 'market', fr: 'Marché couvert', kind: 'outdoor', icon: '🍅', block: [1, 2], side: 'center', offset: 0, size: [26, 8, 22], color: '#c96f4a', theme: 'market', hours: [7, 14], topics: ['vegetables', 'food'] },
  { id: 'station', fr: 'Station de taxis et bus', kind: 'outdoor', icon: '🚌', block: [0, 2], side: 'center', offset: 0, size: [24, 4, 20], color: '#e8b83a', theme: 'transport', hours: [5, 23], topics: ['transport'] },
  { id: 'school', fr: 'École de langue Ennour', kind: 'interior', icon: '🏫', block: [3, 1], side: 'west', offset: 0, size: [16, 12, 12], color: '#e4d2b0', theme: 'school', hours: [8, 18], topics: ['school'] },
  { id: 'pharmacy', fr: 'Pharmacie du Port', kind: 'interior', icon: '💊', block: [2, 1], side: 'north', offset: 0.3, size: [9, 9, 9], color: '#eef3ee', theme: 'pharmacy', hours: [8, 21], topics: ['health'] },
  { id: 'post', fr: 'Poste & Banque', kind: 'interior', icon: '✉️', block: [1, 0], side: 'south', offset: 0.1, size: [16, 13, 11], color: '#f0d36b', theme: 'post', hours: [8, 17], topics: ['post', 'bank'] },
  { id: 'garage', fr: 'Garage Mourad', kind: 'interior', icon: '🔧', block: [3, 2], side: 'south', offset: -0.2, size: [14, 7, 12], color: '#9aa3a8', theme: 'garage', hours: [8, 19], topics: ['car', 'tires'] },
  { id: 'gargote', fr: 'Gargote Chez Lakhdar', kind: 'interior', icon: '🍲', block: [2, 2], side: 'south', offset: -0.3, size: [10, 9, 9], color: '#e7a96a', theme: 'restaurant', hours: [11, 23], topics: ['food'] },
  { id: 'park', fr: 'Jardin & Front de mer', kind: 'outdoor', icon: '🌴', block: [2, 3], side: 'center', offset: 0, size: [28, 2, 28], color: '#7fa65a', theme: 'park', hours: [0, 24], topics: ['smalltalk', 'football', 'weather'] },
];

export const LOCATION_BY_ID: Record<string, LocationDef> = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]));
