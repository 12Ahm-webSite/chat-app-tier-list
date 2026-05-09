"use client";

import { create } from "zustand";

export type TierId = string;

export type TierDefinition = {
  id: TierId;
  label: string;
  color: string;
};

export type TierItem = {
  id: string;
  title: string;
  subtitle: string;
  accent: string;
  image: string;
};

export type RoomSettings = {
  name: string;
  topic: string;
};

export type BoardState = {
  room: RoomSettings;
  tiers: TierDefinition[];
  items: TierItem[];
  placements: Record<string, TierId>;
};

type TierState = BoardState & {
  moveItem: (itemId: string, tierId: TierId) => void;
  setBoardState: (state: BoardState) => void;
  updateRoom: (room: Partial<RoomSettings>) => void;
  addItem: (item: TierItem) => void;
  addItems: (items: TierItem[]) => void;
  updateItem: (itemId: string, item: Partial<Pick<TierItem, "title" | "subtitle">>) => void;
  removeItem: (itemId: string) => void;
  addTier: (tier: TierDefinition) => void;
  updateTier: (tierId: TierId, label: string) => void;
  removeTier: (tierId: TierId) => void;
  resetBoard: () => void;
};

const tiers: TierDefinition[] = [
  { id: "S", label: "S", color: "bg-rose-500" },
  { id: "A", label: "A", color: "bg-orange-400" },
  { id: "B", label: "B", color: "bg-amber-300" },
  { id: "C", label: "C", color: "bg-emerald-400" },
  { id: "D", label: "D", color: "bg-sky-400" },
  { id: "E", label: "E", color: "bg-zinc-400" },
];

const items: TierItem[] = [
  {
    id: "arcane",
    title: "Arcane",
    subtitle: "Series",
    accent: "#ef4444",
    image: "linear-gradient(135deg, #7f1d1d, #f97316 55%, #facc15)",
  },
  {
    id: "hades",
    title: "Hades",
    subtitle: "Game",
    accent: "#22c55e",
    image: "linear-gradient(135deg, #052e16, #16a34a 52%, #fde68a)",
  },
  {
    id: "arrival",
    title: "Arrival",
    subtitle: "Movie",
    accent: "#38bdf8",
    image: "linear-gradient(135deg, #0f172a, #2563eb 55%, #bae6fd)",
  },
  {
    id: "dune",
    title: "Dune",
    subtitle: "Movie",
    accent: "#f59e0b",
    image: "linear-gradient(135deg, #451a03, #d97706 54%, #fef3c7)",
  },
];

function createPlacements(itemList: TierItem[]) {
  return itemList.reduce<Record<string, TierId>>((acc, item) => {
    acc[item.id] = "pool";
    return acc;
  }, {});
}

const initialState: BoardState = {
  room: {
    name: "Friday Ranking Room",
    topic: "Movies, games, and shows",
  },
  tiers,
  items,
  placements: createPlacements(items),
};

export const useTierStore = create<TierState>((set) => ({
  ...initialState,
  moveItem: (itemId, tierId) =>
    set((state) => ({
      placements: {
        ...state.placements,
        [itemId]: tierId,
      },
    })),
  setBoardState: (state) => set(state),
  updateRoom: (room) =>
    set((state) => ({
      room: {
        ...state.room,
        ...room,
      },
    })),
  addItem: (item) =>
    set((state) => ({
      items: [...state.items, item],
      placements: {
        ...state.placements,
        [item.id]: "pool",
      },
    })),
  addItems: (newItems) =>
    set((state) => {
      const existingIds = new Set(state.items.map((item) => item.id));
      const uniqueItems = newItems.filter((item) => !existingIds.has(item.id));

      return {
        items: [...state.items, ...uniqueItems],
        placements: {
          ...state.placements,
          ...createPlacements(uniqueItems),
        },
      };
    }),
  updateItem: (itemId, itemUpdate) =>
    set((state) => ({
      items: state.items.map((item) =>
        item.id === itemId ? { ...item, ...itemUpdate } : item,
      ),
    })),
  removeItem: (itemId) =>
    set((state) => {
      const placements = { ...state.placements };
      delete placements[itemId];

      return {
        items: state.items.filter((item) => item.id !== itemId),
        placements,
      };
    }),
  addTier: (tier) =>
    set((state) => ({
      tiers: [...state.tiers, tier],
    })),
  updateTier: (tierId, label) =>
    set((state) => ({
      tiers: state.tiers.map((tier) =>
        tier.id === tierId ? { ...tier, label } : tier,
      ),
    })),
  removeTier: (tierId) =>
    set((state) => ({
      tiers: state.tiers.filter((tier) => tier.id !== tierId),
      placements: Object.fromEntries(
        Object.entries(state.placements).map(([itemId, placement]) => [
          itemId,
          placement === tierId ? "pool" : placement,
        ]),
      ),
    })),
  resetBoard: () =>
    set((state) => ({
      placements: createPlacements(state.items),
    })),
}));
