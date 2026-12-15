/**
 * Validation des actions proposées par le cerveau (LLM ou scripté) : le moteur
 * reste maître du jeu. On ne garde que les actions autorisées par la fiche du PNJ,
 * on recale objets, quantités, montants et lieux sur les données du jeu.
 */
import type { GameAction, NpcReply, NpcSheet } from '../data/schemas';
import { LOCATION_BY_ID } from '../data/locations';
import { ITEM_BY_ID } from '../data/items';
import { getPack } from '../language/registry';
import { getState } from '../state/store';

export function validateReply(reply: NpcReply, npc: NpcSheet, haggled: Record<string, number>): NpcReply {
  const out: GameAction[] = [];
  const allowed = new Set(npc.allowedActions);
  const priceOf = (item: string) => haggled[item] ?? npc.inventory.find((i) => i.item === item)?.price;
  const vocab = new Set(getPack().vocab.map((v) => v.id));
  let charged = 0;
  const gives: GameAction[] = [];

  for (const a of reply.game_actions) {
    if (!allowed.has(a.type)) continue;
    switch (a.type) {
      case 'give_item': {
        if (!a.item || priceOf(a.item) === undefined) continue;
        const qty = Math.max(1, Math.min(20, a.qty ?? 1));
        gives.push({ type: 'give_item', item: a.item, qty });
        break;
      }
      case 'charge': {
        if (!a.item || priceOf(a.item) === undefined) continue;
        const qty = Math.max(1, Math.min(20, a.qty ?? 1));
        // le montant est recalculé par le moteur (prix catalogue ou négocié)
        const amount = priceOf(a.item)! * qty;
        charged += amount;
        out.push({ type: 'charge', item: a.item, qty, amount });
        break;
      }
      case 'ride':
        if (a.target && LOCATION_BY_ID[a.target]) out.push({ type: 'ride', target: a.target });
        break;
      case 'redirect_to':
        if (a.target && LOCATION_BY_ID[a.target]) out.push({ type: 'redirect_to', target: a.target });
        break;
      case 'friendship':
        out.push({ type: 'friendship', amount: Math.max(-3, Math.min(3, Math.round(a.amount ?? 1))) });
        break;
      case 'teach_word':
        if (a.target && vocab.has(a.target)) out.push(a);
        break;
      case 'set_flag':
        if (a.target && /^haggled:[a-z_]+:\d+$/.test(a.target)) {
          const [, item, p] = a.target.split(':');
          const base = npc.inventory.find((i) => i.item === item)?.price;
          if (base !== undefined && npc.canHaggle) {
            const floor = Math.max(10, Math.floor((base * 0.8) / 10) * 10);
            const price = Math.min(base, Math.max(floor, parseInt(p, 10)));
            out.push({ type: 'set_flag', target: `haggled:${item}:${price}` });
          }
        }
        break;
      case 'take_item': case 'pay_player':
        // décidées par le moteur (livraisons de quête), jamais par le LLM
        break;
      case 'end_conversation': case 'open_shop_ui': case 'quest_progress':
        out.push({ type: a.type });
        break;
    }
  }
  // un objet n'est donné que s'il est payé (et que le joueur en a les moyens)
  if (gives.length) {
    const paid = out.filter((a) => a.type === 'charge').map((a) => a.item);
    const money = getState().money;
    if (charged <= money) for (const g of gives) if (paid.includes(g.item) || (ITEM_BY_ID[g.item ?? '']?.basePrice ?? 1) === 0) out.push(g);
    if (charged > money) for (let i = out.length - 1; i >= 0; i--) if (out[i].type === 'charge') out.splice(i, 1);
  }
  return { ...reply, game_actions: out };
}
